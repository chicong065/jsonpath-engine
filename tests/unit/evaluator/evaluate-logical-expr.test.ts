import '@/evaluator/evaluate-filter-query'

import { describe, expect, it } from 'vitest'

import type { ComparisonExpr, LogicalAndExpr, LogicalOrExpr, ParenExpr, TestExpr } from '@/ast/ast-nodes'
import { evaluateLogicalOrExpr } from '@/evaluator/evaluate-logical-expr'
import { LogicalFalse, LogicalTrue } from '@/functions/function-type-system'

const span = { start: 0, end: 1 }

// Helpers to build AST fragments without a full parser

function makeLitNum(value: number) {
  return { kind: 'literal-number' as const, value, span }
}

function makeCurrentName(name: string) {
  return {
    kind: 'singular-query' as const,
    base: 'current' as const,
    segments: [{ kind: 'singular-name-segment' as const, name, span }],
    span,
  }
}

function makeComparisonExpr(
  left: ComparisonExpr['left'],
  operator: ComparisonExpr['operator'],
  right: ComparisonExpr['right']
): ComparisonExpr {
  return { kind: 'comparison-expr', operator, left, right, span }
}

function makeBasicComparison(
  left: ComparisonExpr['left'],
  operator: ComparisonExpr['operator'],
  right: ComparisonExpr['right']
): LogicalOrExpr {
  const comparison = makeComparisonExpr(left, operator, right)
  const andExpr = {
    kind: 'logical-and-expr',
    operands: [comparison],
    span,
  } satisfies LogicalAndExpr
  return { kind: 'logical-or-expr', operands: [andExpr], span }
}

function makeOrExpr(andExprs: LogicalAndExpr[]): LogicalOrExpr {
  return { kind: 'logical-or-expr', operands: andExprs, span }
}

function makeAndExpr(basics: (ComparisonExpr | TestExpr | ParenExpr)[]): LogicalAndExpr {
  return { kind: 'logical-and-expr', operands: basics, span }
}

// A test-expr that checks @.foo exists (filter-query with current base and a name segment)
function makeExistenceTestExpr(name: string, negated = false): TestExpr {
  return {
    kind: 'test-expr',
    negated,
    test: {
      kind: 'filter-query',
      base: 'current',
      segments: [
        {
          kind: 'child-segment',
          selectors: [{ kind: 'name-selector', name, span }],
          span,
        },
      ],
      span,
    },
    span,
  }
}

describe('evaluateLogicalOrExpr - single comparison', () => {
  it('@.x == 1 is LogicalTrue when current.x === 1', () => {
    const expr = makeBasicComparison(makeCurrentName('x'), '==', makeLitNum(1))
    expect(evaluateLogicalOrExpr(expr, {}, { x: 1 })).toBe(LogicalTrue)
  })

  it('@.x == 1 is LogicalFalse when current.x !== 1', () => {
    const expr = makeBasicComparison(makeCurrentName('x'), '==', makeLitNum(1))
    expect(evaluateLogicalOrExpr(expr, {}, { x: 2 })).toBe(LogicalFalse)
  })

  it('@.x == 1 is LogicalFalse when current.x is absent', () => {
    const expr = makeBasicComparison(makeCurrentName('x'), '==', makeLitNum(1))
    expect(evaluateLogicalOrExpr(expr, {}, {})).toBe(LogicalFalse)
  })
})

describe('evaluateLogicalOrExpr - || short-circuit', () => {
  it('@.x == 1 || @.y == 2 is LogicalTrue when x matches', () => {
    const left = makeAndExpr([makeComparisonExpr(makeCurrentName('x'), '==', makeLitNum(1))])
    const right = makeAndExpr([makeComparisonExpr(makeCurrentName('y'), '==', makeLitNum(2))])
    const expr = makeOrExpr([left, right])
    // x matches, result is LogicalTrue regardless of y
    expect(evaluateLogicalOrExpr(expr, {}, { x: 1, y: 99 })).toBe(LogicalTrue)
  })

  it('@.x == 1 || @.y == 2 is LogicalTrue when y matches', () => {
    const left = makeAndExpr([makeComparisonExpr(makeCurrentName('x'), '==', makeLitNum(1))])
    const right = makeAndExpr([makeComparisonExpr(makeCurrentName('y'), '==', makeLitNum(2))])
    const expr = makeOrExpr([left, right])
    expect(evaluateLogicalOrExpr(expr, {}, { x: 99, y: 2 })).toBe(LogicalTrue)
  })

  it('@.x == 1 || @.y == 2 is LogicalFalse when neither matches', () => {
    const left = makeAndExpr([makeComparisonExpr(makeCurrentName('x'), '==', makeLitNum(1))])
    const right = makeAndExpr([makeComparisonExpr(makeCurrentName('y'), '==', makeLitNum(2))])
    const expr = makeOrExpr([left, right])
    expect(evaluateLogicalOrExpr(expr, {}, { x: 99, y: 99 })).toBe(LogicalFalse)
  })
})

describe('evaluateLogicalOrExpr - && short-circuit', () => {
  it('@.x == 1 && @.y == 2 is LogicalTrue when both match', () => {
    const andExpr = makeAndExpr([
      makeComparisonExpr(makeCurrentName('x'), '==', makeLitNum(1)),
      makeComparisonExpr(makeCurrentName('y'), '==', makeLitNum(2)),
    ])
    const expr = makeOrExpr([andExpr])
    expect(evaluateLogicalOrExpr(expr, {}, { x: 1, y: 2 })).toBe(LogicalTrue)
  })

  it('@.x == 1 && @.y == 2 is LogicalFalse when x does not match', () => {
    const andExpr = makeAndExpr([
      makeComparisonExpr(makeCurrentName('x'), '==', makeLitNum(1)),
      makeComparisonExpr(makeCurrentName('y'), '==', makeLitNum(2)),
    ])
    const expr = makeOrExpr([andExpr])
    expect(evaluateLogicalOrExpr(expr, {}, { x: 99, y: 2 })).toBe(LogicalFalse)
  })

  it('@.x == 1 && @.y == 2 is LogicalFalse when y does not match', () => {
    const andExpr = makeAndExpr([
      makeComparisonExpr(makeCurrentName('x'), '==', makeLitNum(1)),
      makeComparisonExpr(makeCurrentName('y'), '==', makeLitNum(2)),
    ])
    const expr = makeOrExpr([andExpr])
    expect(evaluateLogicalOrExpr(expr, {}, { x: 1, y: 99 })).toBe(LogicalFalse)
  })
})

describe('evaluateLogicalOrExpr - paren-expr negation', () => {
  it('!(@.x == 1) flips LogicalTrue to LogicalFalse', () => {
    const innerOrExpr = makeBasicComparison(makeCurrentName('x'), '==', makeLitNum(1))
    const parenExpr = {
      kind: 'paren-expr',
      negated: true,
      inner: innerOrExpr,
      span,
    } satisfies ParenExpr
    const andExpr = {
      kind: 'logical-and-expr',
      operands: [parenExpr],
      span,
    } satisfies LogicalAndExpr
    const orExpr = { kind: 'logical-or-expr', operands: [andExpr], span } satisfies LogicalOrExpr
    // x == 1 is LogicalTrue, negated becomes LogicalFalse
    expect(evaluateLogicalOrExpr(orExpr, {}, { x: 1 })).toBe(LogicalFalse)
  })

  it('!(@.x == 1) flips LogicalFalse to LogicalTrue', () => {
    const innerOrExpr = makeBasicComparison(makeCurrentName('x'), '==', makeLitNum(1))
    const parenExpr = {
      kind: 'paren-expr',
      negated: true,
      inner: innerOrExpr,
      span,
    } satisfies ParenExpr
    const andExpr = {
      kind: 'logical-and-expr',
      operands: [parenExpr],
      span,
    } satisfies LogicalAndExpr
    const orExpr = { kind: 'logical-or-expr', operands: [andExpr], span } satisfies LogicalOrExpr
    // x != 1, so inner is LogicalFalse, negated becomes LogicalTrue
    expect(evaluateLogicalOrExpr(orExpr, {}, { x: 2 })).toBe(LogicalTrue)
  })

  it('non-negated paren-expr passes through the result', () => {
    const innerOrExpr = makeBasicComparison(makeCurrentName('x'), '==', makeLitNum(5))
    const parenExpr = {
      kind: 'paren-expr',
      negated: false,
      inner: innerOrExpr,
      span,
    } satisfies ParenExpr
    const andExpr = {
      kind: 'logical-and-expr',
      operands: [parenExpr],
      span,
    } satisfies LogicalAndExpr
    const orExpr = { kind: 'logical-or-expr', operands: [andExpr], span } satisfies LogicalOrExpr
    expect(evaluateLogicalOrExpr(orExpr, {}, { x: 5 })).toBe(LogicalTrue)
  })
})

describe('evaluateLogicalOrExpr - test-expr with filter-query (existence test)', () => {
  it('@.foo returns LogicalTrue when current has foo key', () => {
    const andExpr = makeAndExpr([makeExistenceTestExpr('foo')])
    const orExpr = makeOrExpr([andExpr])
    expect(evaluateLogicalOrExpr(orExpr, {}, { foo: 'bar' })).toBe(LogicalTrue)
  })

  it('@.foo returns LogicalFalse when current lacks foo key', () => {
    const andExpr = makeAndExpr([makeExistenceTestExpr('foo')])
    const orExpr = makeOrExpr([andExpr])
    expect(evaluateLogicalOrExpr(orExpr, {}, {})).toBe(LogicalFalse)
  })

  it('!@.foo negates: LogicalFalse when foo exists', () => {
    const andExpr = makeAndExpr([makeExistenceTestExpr('foo', true)])
    const orExpr = makeOrExpr([andExpr])
    expect(evaluateLogicalOrExpr(orExpr, {}, { foo: 'bar' })).toBe(LogicalFalse)
  })

  it('!@.foo negates: LogicalTrue when foo absent', () => {
    const andExpr = makeAndExpr([makeExistenceTestExpr('foo', true)])
    const orExpr = makeOrExpr([andExpr])
    expect(evaluateLogicalOrExpr(orExpr, {}, {})).toBe(LogicalTrue)
  })
})

describe('evaluateLogicalOrExpr - test-expr with function-expr (LogicalType result)', () => {
  it("match(@.s, 'foo.*') returns LogicalTrue when string matches", () => {
    const funcExpr = {
      kind: 'test-expr',
      negated: false,
      test: {
        kind: 'function-expr',
        name: 'match',
        args: [
          {
            kind: 'filter-query',
            base: 'current',
            segments: [
              {
                kind: 'child-segment',
                selectors: [{ kind: 'name-selector', name: 's', span }],
                span,
              },
            ],
            span,
          },
          { kind: 'literal-string', value: 'foo.*', span },
        ],
        span,
      },
      span,
    } satisfies TestExpr
    const andExpr = {
      kind: 'logical-and-expr',
      operands: [funcExpr],
      span,
    } satisfies LogicalAndExpr
    const orExpr = { kind: 'logical-or-expr', operands: [andExpr], span } satisfies LogicalOrExpr
    expect(evaluateLogicalOrExpr(orExpr, {}, { s: 'foobar' })).toBe(LogicalTrue)
  })

  it("match(@.s, 'foo.*') returns LogicalFalse when string does not match", () => {
    const funcExpr = {
      kind: 'test-expr',
      negated: false,
      test: {
        kind: 'function-expr',
        name: 'match',
        args: [
          {
            kind: 'filter-query',
            base: 'current',
            segments: [
              {
                kind: 'child-segment',
                selectors: [{ kind: 'name-selector', name: 's', span }],
                span,
              },
            ],
            span,
          },
          { kind: 'literal-string', value: 'foo.*', span },
        ],
        span,
      },
      span,
    } satisfies TestExpr
    const andExpr = {
      kind: 'logical-and-expr',
      operands: [funcExpr],
      span,
    } satisfies LogicalAndExpr
    const orExpr = { kind: 'logical-or-expr', operands: [andExpr], span } satisfies LogicalOrExpr
    expect(evaluateLogicalOrExpr(orExpr, {}, { s: 'barfoo' })).toBe(LogicalFalse)
  })
})
