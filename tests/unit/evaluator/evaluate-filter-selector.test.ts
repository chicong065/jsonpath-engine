import '@/evaluator/evaluate-filter-query'

import { describe, expect, it } from 'vitest'

import type { FilterSelector, LogicalOrExpr } from '@/ast/ast-nodes'
import { evaluateFilterSelector } from '@/evaluator/evaluate-filter-selector'
import { LogicalTrue } from '@/functions/function-type-system'
import type { JsonPathNode, JsonValue } from '@/types/public-types'

const span = { start: 0, end: 1 }

function makeNode(value: unknown, path = '$'): JsonPathNode {
  return { value: value as JsonValue, path }
}

// A simple LogicalOrExpr that compares @.active == true
function makeActiveTrueExpr(): LogicalOrExpr {
  return {
    kind: 'logical-or-expr',
    operands: [
      {
        kind: 'logical-and-expr',
        operands: [
          {
            kind: 'comparison-expr',
            operator: '==',
            left: {
              kind: 'singular-query',
              base: 'current',
              segments: [{ kind: 'singular-name-segment', name: 'active', span }],
              span,
            },
            right: { kind: 'literal-true', span },
            span,
          },
        ],
        span,
      },
    ],
    span,
  }
}

// A LogicalOrExpr that is always LogicalTrue (0 == 0)
function makeAlwaysTrueExpr(): LogicalOrExpr {
  return {
    kind: 'logical-or-expr',
    operands: [
      {
        kind: 'logical-and-expr',
        operands: [
          {
            kind: 'comparison-expr',
            operator: '==',
            left: { kind: 'literal-number', value: 0, span },
            right: { kind: 'literal-number', value: 0, span },
            span,
          },
        ],
        span,
      },
    ],
    span,
  }
}

// A LogicalOrExpr that is always LogicalFalse (0 == 1)
function makeAlwaysFalseExpr(): LogicalOrExpr {
  return {
    kind: 'logical-or-expr',
    operands: [
      {
        kind: 'logical-and-expr',
        operands: [
          {
            kind: 'comparison-expr',
            operator: '==',
            left: { kind: 'literal-number', value: 0, span },
            right: { kind: 'literal-number', value: 1, span },
            span,
          },
        ],
        span,
      },
    ],
    span,
  }
}

function makeFilterSelector(expr: LogicalOrExpr): FilterSelector {
  return { kind: 'filter-selector', expr, span }
}

describe('evaluateFilterSelector - array of objects', () => {
  it('returns the elements where the expression evaluates to LogicalTrue', () => {
    const data = [
      { active: true, name: 'alice' },
      { active: false, name: 'bob' },
      { active: true, name: 'carol' },
    ]
    const node = makeNode(data)
    const result = evaluateFilterSelector(makeFilterSelector(makeActiveTrueExpr()), node, data)
    expect(result).toHaveLength(2)
    expect((result[0]!.value as Record<string, JsonValue>)['name']).toBe('alice')
    expect((result[1]!.value as Record<string, JsonValue>)['name']).toBe('carol')
  })

  it('returns empty when no element matches', () => {
    const data = [{ active: false }, { active: false }]
    const node = makeNode(data)
    const result = evaluateFilterSelector(makeFilterSelector(makeActiveTrueExpr()), node, data)
    expect(result).toHaveLength(0)
  })

  it('returns all elements when expression is always LogicalTrue', () => {
    const data = [1, 2, 3]
    const node = makeNode(data)
    const result = evaluateFilterSelector(makeFilterSelector(makeAlwaysTrueExpr()), node, data)
    expect(result).toHaveLength(3)
  })

  it('returns no elements when expression is always LogicalFalse', () => {
    const data = [1, 2, 3]
    const node = makeNode(data)
    const result = evaluateFilterSelector(makeFilterSelector(makeAlwaysFalseExpr()), node, data)
    expect(result).toHaveLength(0)
  })

  it('builds correct index paths for array children', () => {
    const data = [10, 20, 30]
    const node = makeNode(data, '$')
    const result = evaluateFilterSelector(makeFilterSelector(makeAlwaysTrueExpr()), node, data)
    expect(result[0]!.path).toBe('$[0]')
    expect(result[1]!.path).toBe('$[1]')
    expect(result[2]!.path).toBe('$[2]')
  })
})

describe('evaluateFilterSelector - object of objects', () => {
  it('returns the values whose expression evaluates to LogicalTrue', () => {
    const data = {
      a: { active: true },
      b: { active: false },
      c: { active: true },
    }
    const node = makeNode(data)
    const result = evaluateFilterSelector(makeFilterSelector(makeActiveTrueExpr()), node, data)
    expect(result).toHaveLength(2)
  })

  it('builds correct name paths for object values', () => {
    const data = { x: 1, y: 2 }
    const node = makeNode(data, '$')
    const result = evaluateFilterSelector(makeFilterSelector(makeAlwaysTrueExpr()), node, data)
    expect(result[0]!.path).toBe("$['x']")
    expect(result[1]!.path).toBe("$['y']")
  })
})

describe('evaluateFilterSelector - primitive node returns empty', () => {
  it('returns empty for a string value', () => {
    const node = makeNode('hello')
    const result = evaluateFilterSelector(makeFilterSelector(makeAlwaysTrueExpr()), node, 'hello')
    expect(result).toHaveLength(0)
  })

  it('returns empty for a number value', () => {
    const node = makeNode(42)
    const result = evaluateFilterSelector(makeFilterSelector(makeAlwaysTrueExpr()), node, 42)
    expect(result).toHaveLength(0)
  })

  it('returns empty for null', () => {
    const node = makeNode(null)
    const result = evaluateFilterSelector(makeFilterSelector(makeAlwaysTrueExpr()), node, null)
    expect(result).toHaveLength(0)
  })
})

describe('evaluateFilterSelector - logical-true result in test-expr', () => {
  it('filter with test-expr that checks existence of a key', () => {
    // [?@.foo] against [{ foo: 1 }, {}, { foo: 3 }]
    const data = [{ foo: 1 }, {}, { foo: 3 }]
    const existenceExpr = {
      kind: 'logical-or-expr',
      operands: [
        {
          kind: 'logical-and-expr',
          operands: [
            {
              kind: 'test-expr',
              negated: false,
              test: {
                kind: 'filter-query',
                base: 'current',
                segments: [
                  {
                    kind: 'child-segment',
                    selectors: [{ kind: 'name-selector', name: 'foo', span }],
                    span,
                  },
                ],
                span,
              },
              span,
            },
          ],
          span,
        },
      ],
      span,
    } satisfies LogicalOrExpr
    const node = makeNode(data)
    const result = evaluateFilterSelector(makeFilterSelector(existenceExpr), node, data)
    expect(result).toHaveLength(2)
    expect((result[0]!.value as Record<string, JsonValue>)['foo']).toBe(1)
    expect((result[1]!.value as Record<string, JsonValue>)['foo']).toBe(3)
  })
})

describe('evaluateFilterSelector - result is LogicalTrue sentinel', () => {
  it('check that the result symbol is LogicalTrue (sanity)', () => {
    // Verify LogicalTrue symbol imported correctly
    expect(typeof LogicalTrue).toBe('symbol')
  })
})
