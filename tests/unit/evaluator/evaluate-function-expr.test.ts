import { describe, expect, it } from 'vitest'

import { registerFunction, unregisterFunction } from '@/api/function-registry'
import type { FunctionExpr } from '@/ast/ast-nodes'
import { evaluateFunctionExpr } from '@/evaluator/evaluate-function-expr'
import { LogicalTrue, Nothing } from '@/functions/function-type-system'

const span = { start: 0, end: 1 }

describe('evaluateFunctionExpr - ValueType literal args', () => {
  it("length('abc') returns 3", () => {
    const expr = {
      kind: 'function-expr',
      name: 'length',
      args: [{ kind: 'literal-string', value: 'abc', span }],
      span,
    } satisfies FunctionExpr
    expect(evaluateFunctionExpr(expr, {}, {})).toBe(3)
  })

  it("length('') returns 0", () => {
    const expr = {
      kind: 'function-expr',
      name: 'length',
      args: [{ kind: 'literal-string', value: '', span }],
      span,
    } satisfies FunctionExpr
    expect(evaluateFunctionExpr(expr, {}, {})).toBe(0)
  })

  it('length(42) returns Nothing (number not applicable)', () => {
    const expr = {
      kind: 'function-expr',
      name: 'length',
      args: [{ kind: 'literal-number', value: 42, span }],
      span,
    } satisfies FunctionExpr
    expect(evaluateFunctionExpr(expr, {}, {})).toBe(Nothing)
  })

  it('length with null literal returns Nothing', () => {
    const expr = {
      kind: 'function-expr',
      name: 'length',
      args: [{ kind: 'literal-null', span }],
      span,
    } satisfies FunctionExpr
    expect(evaluateFunctionExpr(expr, {}, {})).toBe(Nothing)
  })

  it('length with true literal returns Nothing', () => {
    const expr = {
      kind: 'function-expr',
      name: 'length',
      args: [{ kind: 'literal-true', span }],
      span,
    } satisfies FunctionExpr
    expect(evaluateFunctionExpr(expr, {}, {})).toBe(Nothing)
  })

  it('length with false literal returns Nothing', () => {
    const expr = {
      kind: 'function-expr',
      name: 'length',
      args: [{ kind: 'literal-false', span }],
      span,
    } satisfies FunctionExpr
    expect(evaluateFunctionExpr(expr, {}, {})).toBe(Nothing)
  })
})

describe('evaluateFunctionExpr - nested ValueType function args', () => {
  it("length(length('hello')) - nested ValueType fn: length(5) returns Nothing", () => {
    const inner = {
      kind: 'function-expr',
      name: 'length',
      args: [{ kind: 'literal-string', value: 'hello', span }],
      span,
    } satisfies FunctionExpr
    const outer = {
      kind: 'function-expr',
      name: 'length',
      args: [inner],
      span,
    } satisfies FunctionExpr
    // length('hello') = 5, length(5) = Nothing (number not applicable)
    expect(evaluateFunctionExpr(outer, {}, {})).toBe(Nothing)
  })

  it("length(length('abc')) returns Nothing (length of number is Nothing)", () => {
    const inner = {
      kind: 'function-expr',
      name: 'length',
      args: [{ kind: 'literal-string', value: 'abc', span }],
      span,
    } satisfies FunctionExpr
    const outer = {
      kind: 'function-expr',
      name: 'length',
      args: [inner],
      span,
    } satisfies FunctionExpr
    expect(evaluateFunctionExpr(outer, {}, {})).toBe(Nothing)
  })
})

describe('evaluateFunctionExpr - unknown function throws', () => {
  it('throws for a function name not in the registry', () => {
    const expr = {
      kind: 'function-expr',
      name: 'definitely_not_registered_xyz',
      args: [],
      span,
    } satisfies FunctionExpr
    expect(() => evaluateFunctionExpr(expr, {}, {})).toThrow()
  })
})

describe('evaluateFunctionExpr - user-thrown errors are wrapped via Error.cause', () => {
  it('wraps user function errors preserving original as cause', async () => {
    const throwingFn = {
      argTypes: [] as const,
      resultType: 'ValueType' as const,
      evaluate() {
        throw new TypeError('user error from evaluate')
      },
    }
    registerFunction('throwing_fn_test_32', throwingFn)

    const expr = {
      kind: 'function-expr',
      name: 'throwing_fn_test_32',
      args: [],
      span,
    } satisfies FunctionExpr

    try {
      evaluateFunctionExpr(expr, {}, {})
      expect.fail('expected an error to be thrown')
    } catch (caught) {
      expect(caught).toBeInstanceOf(Error)
      if (caught instanceof Error) {
        expect(caught.cause).toBeInstanceOf(TypeError)
        if (caught.cause instanceof TypeError) {
          expect(caught.cause.message).toBe('user error from evaluate')
        }
      }
    } finally {
      unregisterFunction('throwing_fn_test_32')
    }
  })
})

describe('evaluateFunctionExpr - match function with two ValueType string literals', () => {
  it("match('hello', 'h.*') returns LogicalTrue", () => {
    const expr = {
      kind: 'function-expr',
      name: 'match',
      args: [
        { kind: 'literal-string', value: 'hello', span },
        { kind: 'literal-string', value: 'h.*', span },
      ],
      span,
    } satisfies FunctionExpr
    expect(evaluateFunctionExpr(expr, {}, {})).toBe(LogicalTrue)
  })
})
