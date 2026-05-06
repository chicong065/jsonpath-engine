import { describe, expect, it } from 'vitest'

import type { ComparisonExpr, ComparisonOperator } from '@/ast/ast-nodes'
import { evaluateComparisonExpr } from '@/evaluator/evaluate-comparison-expr'
import { LogicalFalse, LogicalTrue, Nothing } from '@/functions/function-type-system'

const span = { start: 0, end: 1 }

function makeExpr(
  operator: ComparisonOperator,
  leftValue: number | string | boolean | null | typeof Nothing,
  rightValue: number | string | boolean | null | typeof Nothing
): ComparisonExpr {
  function literalComparable(val: number | string | boolean | null | typeof Nothing) {
    if (val === Nothing) {
      return { kind: 'singular-query' as const, base: 'root' as const, segments: [], span }
    }
    if (typeof val === 'number') {
      return { kind: 'literal-number' as const, value: val, span }
    }
    if (typeof val === 'string') {
      return { kind: 'literal-string' as const, value: val, span }
    }
    if (val === true) {
      return { kind: 'literal-true' as const, span }
    }
    if (val === false) {
      return { kind: 'literal-false' as const, span }
    }
    return { kind: 'literal-null' as const, span }
  }
  return {
    kind: 'comparison-expr',
    operator,
    left: literalComparable(leftValue),
    right: literalComparable(rightValue),
    span,
  }
}

describe('evaluateComparisonExpr - equality ==', () => {
  it('Nothing == Nothing is LogicalTrue', () => {
    expect(evaluateComparisonExpr(makeExpr('==', Nothing, Nothing), {}, {})).toBe(LogicalTrue)
  })

  it('Nothing == 1 is LogicalFalse', () => {
    expect(evaluateComparisonExpr(makeExpr('==', Nothing, 1), {}, {})).toBe(LogicalFalse)
  })

  it('1 == Nothing is LogicalFalse', () => {
    expect(evaluateComparisonExpr(makeExpr('==', 1, Nothing), {}, {})).toBe(LogicalFalse)
  })

  it('number equality: same value', () => {
    expect(evaluateComparisonExpr(makeExpr('==', 5, 5), {}, {})).toBe(LogicalTrue)
  })

  it('number equality: different values', () => {
    expect(evaluateComparisonExpr(makeExpr('==', 5, 6), {}, {})).toBe(LogicalFalse)
  })

  it('string equality: same value', () => {
    expect(evaluateComparisonExpr(makeExpr('==', 'abc', 'abc'), {}, {})).toBe(LogicalTrue)
  })

  it('string equality: different values', () => {
    expect(evaluateComparisonExpr(makeExpr('==', 'abc', 'def'), {}, {})).toBe(LogicalFalse)
  })

  it('boolean true == true', () => {
    expect(evaluateComparisonExpr(makeExpr('==', true, true), {}, {})).toBe(LogicalTrue)
  })

  it('boolean true == false is LogicalFalse', () => {
    expect(evaluateComparisonExpr(makeExpr('==', true, false), {}, {})).toBe(LogicalFalse)
  })

  it('null == null is LogicalTrue', () => {
    expect(evaluateComparisonExpr(makeExpr('==', null, null), {}, {})).toBe(LogicalTrue)
  })

  it('mixed types: number == string is LogicalFalse', () => {
    expect(evaluateComparisonExpr(makeExpr('==', 1, '1'), {}, {})).toBe(LogicalFalse)
  })

  it('mixed types: null == false is LogicalFalse', () => {
    expect(evaluateComparisonExpr(makeExpr('==', null, false), {}, {})).toBe(LogicalFalse)
  })
})

describe('evaluateComparisonExpr - inequality !=', () => {
  it('Nothing != Nothing is LogicalFalse', () => {
    expect(evaluateComparisonExpr(makeExpr('!=', Nothing, Nothing), {}, {})).toBe(LogicalFalse)
  })

  it('Nothing != 1 is LogicalTrue', () => {
    expect(evaluateComparisonExpr(makeExpr('!=', Nothing, 1), {}, {})).toBe(LogicalTrue)
  })

  it('5 != 5 is LogicalFalse', () => {
    expect(evaluateComparisonExpr(makeExpr('!=', 5, 5), {}, {})).toBe(LogicalFalse)
  })

  it('5 != 6 is LogicalTrue', () => {
    expect(evaluateComparisonExpr(makeExpr('!=', 5, 6), {}, {})).toBe(LogicalTrue)
  })
})

describe('evaluateComparisonExpr - ordering operators', () => {
  it('3 < 5 is LogicalTrue', () => {
    expect(evaluateComparisonExpr(makeExpr('<', 3, 5), {}, {})).toBe(LogicalTrue)
  })

  it('5 < 3 is LogicalFalse', () => {
    expect(evaluateComparisonExpr(makeExpr('<', 5, 3), {}, {})).toBe(LogicalFalse)
  })

  it('3 <= 3 is LogicalTrue', () => {
    expect(evaluateComparisonExpr(makeExpr('<=', 3, 3), {}, {})).toBe(LogicalTrue)
  })

  it('3 <= 4 is LogicalTrue', () => {
    expect(evaluateComparisonExpr(makeExpr('<=', 3, 4), {}, {})).toBe(LogicalTrue)
  })

  it('4 <= 3 is LogicalFalse', () => {
    expect(evaluateComparisonExpr(makeExpr('<=', 4, 3), {}, {})).toBe(LogicalFalse)
  })

  it('5 > 3 is LogicalTrue', () => {
    expect(evaluateComparisonExpr(makeExpr('>', 5, 3), {}, {})).toBe(LogicalTrue)
  })

  it('3 > 5 is LogicalFalse', () => {
    expect(evaluateComparisonExpr(makeExpr('>', 3, 5), {}, {})).toBe(LogicalFalse)
  })

  it('5 >= 5 is LogicalTrue', () => {
    expect(evaluateComparisonExpr(makeExpr('>=', 5, 5), {}, {})).toBe(LogicalTrue)
  })

  // String ordering is lexicographic per RFC 9535 CTS. The CTS explicitly
  // expects `"a" < "b"` to be LogicalTrue (same-type string comparison).
  it("string ordering: 'a' < 'b' is LogicalTrue", () => {
    expect(evaluateComparisonExpr(makeExpr('<', 'a', 'b'), {}, {})).toBe(LogicalTrue)
  })

  it("string ordering: 'b' > 'a' is LogicalTrue", () => {
    expect(evaluateComparisonExpr(makeExpr('>', 'b', 'a'), {}, {})).toBe(LogicalTrue)
  })

  it("string ordering: 'b' < 'a' is LogicalFalse", () => {
    expect(evaluateComparisonExpr(makeExpr('<', 'b', 'a'), {}, {})).toBe(LogicalFalse)
  })

  it('string vs number ordering returns LogicalFalse for <', () => {
    expect(evaluateComparisonExpr(makeExpr('<', 'a', 1), {}, {})).toBe(LogicalFalse)
  })

  it('string vs number ordering returns LogicalFalse for >', () => {
    expect(evaluateComparisonExpr(makeExpr('>', 'a', 1), {}, {})).toBe(LogicalFalse)
  })

  it('null <= null is LogicalTrue (equality component)', () => {
    expect(evaluateComparisonExpr(makeExpr('<=', null, null), {}, {})).toBe(LogicalTrue)
  })

  it('null >= null is LogicalTrue (equality component)', () => {
    expect(evaluateComparisonExpr(makeExpr('>=', null, null), {}, {})).toBe(LogicalTrue)
  })

  it('null < null is LogicalFalse (not ordered)', () => {
    expect(evaluateComparisonExpr(makeExpr('<', null, null), {}, {})).toBe(LogicalFalse)
  })

  it('Nothing < 1 is LogicalFalse', () => {
    expect(evaluateComparisonExpr(makeExpr('<', Nothing, 1), {}, {})).toBe(LogicalFalse)
  })
})

describe('evaluateComparisonExpr - deep equality for arrays and objects', () => {
  it('equal arrays via singular query comparison', () => {
    // We need a way to get arrays into comparable position via singular-query
    // Build a ComparisonExpr that compares two singular queries resolving to arrays
    const root = { arr: [1, 2, 3] }
    const expr = {
      kind: 'comparison-expr',
      operator: '==',
      left: {
        kind: 'singular-query',
        base: 'root',
        segments: [{ kind: 'singular-name-segment', name: 'arr', span }],
        span,
      },
      right: {
        kind: 'singular-query',
        base: 'root',
        segments: [{ kind: 'singular-name-segment', name: 'arr', span }],
        span,
      },
      span,
    } satisfies ComparisonExpr
    expect(evaluateComparisonExpr(expr, root, {})).toBe(LogicalTrue)
  })

  it('unequal arrays', () => {
    const root = { a: [1, 2], b: [1, 3] }
    const expr = {
      kind: 'comparison-expr',
      operator: '==',
      left: {
        kind: 'singular-query',
        base: 'root',
        segments: [{ kind: 'singular-name-segment', name: 'a', span }],
        span,
      },
      right: {
        kind: 'singular-query',
        base: 'root',
        segments: [{ kind: 'singular-name-segment', name: 'b', span }],
        span,
      },
      span,
    } satisfies ComparisonExpr
    expect(evaluateComparisonExpr(expr, root, {})).toBe(LogicalFalse)
  })

  it('equal objects regardless of key insertion order', () => {
    const root = { x: { a: 1, b: 2 }, y: { b: 2, a: 1 } }
    const expr = {
      kind: 'comparison-expr',
      operator: '==',
      left: {
        kind: 'singular-query',
        base: 'root',
        segments: [{ kind: 'singular-name-segment', name: 'x', span }],
        span,
      },
      right: {
        kind: 'singular-query',
        base: 'root',
        segments: [{ kind: 'singular-name-segment', name: 'y', span }],
        span,
      },
      span,
    } satisfies ComparisonExpr
    expect(evaluateComparisonExpr(expr, root, {})).toBe(LogicalTrue)
  })

  it('unequal objects', () => {
    const root = { x: { a: 1 }, y: { a: 2 } }
    const expr = {
      kind: 'comparison-expr',
      operator: '==',
      left: {
        kind: 'singular-query',
        base: 'root',
        segments: [{ kind: 'singular-name-segment', name: 'x', span }],
        span,
      },
      right: {
        kind: 'singular-query',
        base: 'root',
        segments: [{ kind: 'singular-name-segment', name: 'y', span }],
        span,
      },
      span,
    } satisfies ComparisonExpr
    expect(evaluateComparisonExpr(expr, root, {})).toBe(LogicalFalse)
  })
})
