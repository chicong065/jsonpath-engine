import { describe, expect, it } from 'vitest'

import type { ChildSegment, DescendantSegment } from '@/ast/ast-nodes'
import { evaluateChildSegment, evaluateDescendantSegment } from '@/evaluator/evaluate-segments'
import type { JsonPathNode, JsonValue } from '@/types/public-types'

const span = { start: 0, end: 1 }

function makeNode(value: unknown, path = '$'): JsonPathNode {
  return { value: value as JsonValue, path }
}

function makeNameSelector(name: string) {
  return { kind: 'name-selector' as const, name, span }
}

function makeIndexSelector(index: number) {
  return { kind: 'index-selector' as const, index, span }
}

function makeWildcardSelector() {
  return { kind: 'wildcard-selector' as const, span }
}

describe('evaluateChildSegment - single name selector', () => {
  it('returns the named key from an object', () => {
    const node = makeNode({ foo: 42 })
    const segment = {
      kind: 'child-segment',
      selectors: [makeNameSelector('foo')],
      span,
    } satisfies ChildSegment
    const result = evaluateChildSegment(segment, node, {})
    expect(result).toHaveLength(1)
    expect(result[0]!.value).toBe(42)
  })

  it('returns empty when the key is absent', () => {
    const node = makeNode({ bar: 1 })
    const segment = {
      kind: 'child-segment',
      selectors: [makeNameSelector('foo')],
      span,
    } satisfies ChildSegment
    const result = evaluateChildSegment(segment, node, {})
    expect(result).toHaveLength(0)
  })
})

describe('evaluateChildSegment - single index selector', () => {
  it('returns the element at the given index', () => {
    const node = makeNode([10, 20, 30])
    const segment = {
      kind: 'child-segment',
      selectors: [makeIndexSelector(1)],
      span,
    } satisfies ChildSegment
    const result = evaluateChildSegment(segment, node, {})
    expect(result).toHaveLength(1)
    expect(result[0]!.value).toBe(20)
  })
})

describe('evaluateChildSegment - multiple selectors concatenated', () => {
  it('concatenates results from multiple name selectors in selector order', () => {
    const node = makeNode({ a: 1, b: 2, c: 3 })
    const segment = {
      kind: 'child-segment',
      selectors: [makeNameSelector('a'), makeNameSelector('c')],
      span,
    } satisfies ChildSegment
    const result = evaluateChildSegment(segment, node, {})
    expect(result).toHaveLength(2)
    expect(result[0]!.value).toBe(1)
    expect(result[1]!.value).toBe(3)
  })

  it('wildcard and name selectors concatenate (wildcard first)', () => {
    const node = makeNode({ a: 1, b: 2 })
    const segment = {
      kind: 'child-segment',
      selectors: [makeWildcardSelector(), makeNameSelector('a')],
      span,
    } satisfies ChildSegment
    const result = evaluateChildSegment(segment, node, {})
    // Wildcard gives [1, 2], then name 'a' gives [1] -- total 3
    expect(result).toHaveLength(3)
    expect(result[0]!.value).toBe(1)
    expect(result[1]!.value).toBe(2)
    expect(result[2]!.value).toBe(1)
  })
})

describe('evaluateChildSegment - mixed filter and non-filter selectors', () => {
  it('filter selector combined with name selector', () => {
    const data = [{ x: 1 }, { x: 2 }, { x: 3 }]
    const node = makeNode(data)

    const alwaysTrueExpr = {
      kind: 'logical-or-expr' as const,
      operands: [
        {
          kind: 'logical-and-expr' as const,
          operands: [
            {
              kind: 'comparison-expr' as const,
              operator: '==' as const,
              left: { kind: 'literal-number' as const, value: 0, span },
              right: { kind: 'literal-number' as const, value: 0, span },
              span,
            },
          ],
          span,
        },
      ],
      span,
    }

    const segment = {
      kind: 'child-segment',
      selectors: [{ kind: 'filter-selector' as const, expr: alwaysTrueExpr, span }, makeIndexSelector(0)],
      span,
    } satisfies ChildSegment

    const result = evaluateChildSegment(segment, node, data)
    // Filter gives all 3 elements, index 0 gives the first element -> 4 total
    expect(result).toHaveLength(4)
  })
})

describe('evaluateChildSegment - correct paths', () => {
  it('builds paths for multi-selector segment', () => {
    const node = makeNode({ a: 1, b: 2 }, '$')
    const segment = {
      kind: 'child-segment',
      selectors: [makeNameSelector('a'), makeNameSelector('b')],
      span,
    } satisfies ChildSegment
    const result = evaluateChildSegment(segment, node, {})
    expect(result[0]!.path).toBe("$['a']")
    expect(result[1]!.path).toBe("$['b']")
  })
})

describe('evaluateDescendantSegment - name selector on nested object', () => {
  it("finds all keys named 'x' at any depth", () => {
    const data = { x: 1, inner: { x: 2, deep: { x: 3 } } }
    const node = makeNode(data)
    const segment = {
      kind: 'descendant-segment',
      selectors: [makeNameSelector('x')],
      span,
    } satisfies DescendantSegment
    const result = evaluateDescendantSegment(segment, node, data)
    expect(result).toHaveLength(3)
    expect(result.map((n) => n.value)).toEqual([1, 2, 3])
  })

  it('visits root first (preorder) then children', () => {
    const data = { a: { a: 2 } }
    const node = makeNode(data)
    const segment = {
      kind: 'descendant-segment',
      selectors: [makeNameSelector('a')],
      span,
    } satisfies DescendantSegment
    const result = evaluateDescendantSegment(segment, node, data)
    // Root level 'a' -> { a: 2 }, then descend into that, which also has 'a' -> 2
    expect(result).toHaveLength(2)
    expect((result[0]!.value as Record<string, JsonValue>)['a']).toBe(2)
    expect(result[1]!.value).toBe(2)
  })
})

describe('evaluateDescendantSegment - wildcard on nested array', () => {
  it('collects all values across nested arrays (depth-first preorder)', () => {
    const data = [
      [1, 2],
      [3, 4],
    ]
    const node = makeNode(data)
    const segment = {
      kind: 'descendant-segment',
      selectors: [{ kind: 'wildcard-selector' as const, span }],
      span,
    } satisfies DescendantSegment
    const result = evaluateDescendantSegment(segment, node, data)
    // Visits: root -> [1,2] -> 1 -> 2 -> [3,4] -> 3 -> 4
    // Wildcard at root yields [[1,2],[3,4]]
    // Wildcard at [1,2] yields [1,2]
    // Wildcard at 1 yields []
    // Wildcard at 2 yields []
    // Wildcard at [3,4] yields [3,4]
    // Wildcard at 3 yields []
    // Wildcard at 4 yields []
    // Total: 2 + 2 + 0 + 0 + 2 + 0 + 0 = 6
    expect(result).toHaveLength(6)
  })
})

describe('evaluateDescendantSegment - builds correct paths', () => {
  it('paths reflect the depth traversal', () => {
    const data = { a: 1, b: { c: 2 } }
    const node = makeNode(data, '$')
    const segment = {
      kind: 'descendant-segment',
      selectors: [makeWildcardSelector()],
      span,
    } satisfies DescendantSegment
    const result = evaluateDescendantSegment(segment, node, data)
    // Visits: $ -> $['a'] (leaf) -> $['b'] -> $['b']['c'] (leaf)
    // Wildcard at $: yields $['a'] and $['b']
    // Wildcard at $['a'] (value 1, primitive): yields nothing
    // Wildcard at $['b'] (object): yields $['b']['c']
    // Wildcard at $['b']['c'] (value 2, primitive): yields nothing
    expect(result.map((n) => n.path)).toEqual(["$['a']", "$['b']", "$['b']['c']"])
  })
})

describe('evaluateDescendantSegment - no matches returns empty', () => {
  it('returns empty when no descendant matches the selector', () => {
    const data = { x: 1, y: 2 }
    const node = makeNode(data)
    const segment = {
      kind: 'descendant-segment',
      selectors: [makeNameSelector('z')],
      span,
    } satisfies DescendantSegment
    const result = evaluateDescendantSegment(segment, node, data)
    expect(result).toHaveLength(0)
  })
})
