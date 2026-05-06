import { describe, expect, it } from 'vitest'

import { evaluateNonFilterSelector } from '@/evaluator/evaluate-selectors'
import type { JsonPathNode, JsonValue } from '@/types/public-types'

const span = { start: 0, end: 1 }

function makeNode(value: unknown, path = '$'): JsonPathNode {
  return { value: value as JsonValue, path }
}

describe('evaluateNonFilterSelector - name-selector', () => {
  it('returns the value at the named key of an object', () => {
    const node = makeNode({ foo: 42 })
    const result = evaluateNonFilterSelector({ kind: 'name-selector', name: 'foo', span }, node)
    expect(result).toHaveLength(1)
    expect(result[0]!.value).toBe(42)
    expect(result[0]!.path).toBe("$['foo']")
  })

  it('returns empty when key is absent from the object', () => {
    const node = makeNode({ bar: 1 })
    const result = evaluateNonFilterSelector({ kind: 'name-selector', name: 'foo', span }, node)
    expect(result).toHaveLength(0)
  })

  it('returns empty when node value is an array', () => {
    const node = makeNode([1, 2, 3])
    const result = evaluateNonFilterSelector({ kind: 'name-selector', name: '0', span }, node)
    expect(result).toHaveLength(0)
  })

  it('returns empty when node value is a primitive string', () => {
    const node = makeNode('hello')
    const result = evaluateNonFilterSelector({ kind: 'name-selector', name: 'length', span }, node)
    expect(result).toHaveLength(0)
  })

  it('returns empty when node value is null', () => {
    const node = makeNode(null)
    const result = evaluateNonFilterSelector({ kind: 'name-selector', name: 'foo', span }, node)
    expect(result).toHaveLength(0)
  })

  it('appends the name segment to the parent path', () => {
    const node = makeNode({ b: 99 }, "$['a']")
    const result = evaluateNonFilterSelector({ kind: 'name-selector', name: 'b', span }, node)
    expect(result[0]!.path).toBe("$['a']['b']")
  })
})

describe('evaluateNonFilterSelector - index-selector', () => {
  it('returns the element at a non-negative index', () => {
    const node = makeNode([10, 20, 30])
    const result = evaluateNonFilterSelector({ kind: 'index-selector', index: 1, span }, node)
    expect(result).toHaveLength(1)
    expect(result[0]!.value).toBe(20)
    expect(result[0]!.path).toBe('$[1]')
  })

  it('resolves a negative index from the end of the array', () => {
    const node = makeNode([10, 20, 30])
    const result = evaluateNonFilterSelector({ kind: 'index-selector', index: -1, span }, node)
    expect(result).toHaveLength(1)
    expect(result[0]!.value).toBe(30)
  })

  it('returns empty when the positive index is out of range', () => {
    const node = makeNode([10, 20])
    const result = evaluateNonFilterSelector({ kind: 'index-selector', index: 5, span }, node)
    expect(result).toHaveLength(0)
  })

  it('returns empty when the negative index is out of range', () => {
    const node = makeNode([10, 20])
    const result = evaluateNonFilterSelector({ kind: 'index-selector', index: -3, span }, node)
    expect(result).toHaveLength(0)
  })

  it('returns empty when node value is an object', () => {
    const node = makeNode({ 0: 'a' })
    const result = evaluateNonFilterSelector({ kind: 'index-selector', index: 0, span }, node)
    expect(result).toHaveLength(0)
  })

  it('appends the index to the parent path', () => {
    const node = makeNode(
      [
        [1, 2],
        [3, 4],
      ],
      '$'
    )
    const result = evaluateNonFilterSelector({ kind: 'index-selector', index: 1, span }, node)
    expect(result[0]!.path).toBe('$[1]')
  })
})

describe('evaluateNonFilterSelector - wildcard-selector', () => {
  it('returns all values of an object in insertion order', () => {
    const node = makeNode({ a: 1, b: 2, c: 3 })
    const result = evaluateNonFilterSelector({ kind: 'wildcard-selector', span }, node)
    expect(result).toHaveLength(3)
    expect(result[0]!.value).toBe(1)
    expect(result[1]!.value).toBe(2)
    expect(result[2]!.value).toBe(3)
  })

  it('returns all elements of an array in index order', () => {
    const node = makeNode([10, 20, 30])
    const result = evaluateNonFilterSelector({ kind: 'wildcard-selector', span }, node)
    expect(result).toHaveLength(3)
    expect(result[0]!.value).toBe(10)
    expect(result[1]!.value).toBe(20)
    expect(result[2]!.value).toBe(30)
  })

  it('returns empty for a primitive (string)', () => {
    const node = makeNode('hello')
    const result = evaluateNonFilterSelector({ kind: 'wildcard-selector', span }, node)
    expect(result).toHaveLength(0)
  })

  it('returns empty for a number primitive', () => {
    const node = makeNode(42)
    const result = evaluateNonFilterSelector({ kind: 'wildcard-selector', span }, node)
    expect(result).toHaveLength(0)
  })

  it('returns empty for null', () => {
    const node = makeNode(null)
    const result = evaluateNonFilterSelector({ kind: 'wildcard-selector', span }, node)
    expect(result).toHaveLength(0)
  })

  it('builds correct paths for object values', () => {
    const node = makeNode({ x: 1, y: 2 }, '$')
    const result = evaluateNonFilterSelector({ kind: 'wildcard-selector', span }, node)
    expect(result[0]!.path).toBe("$['x']")
    expect(result[1]!.path).toBe("$['y']")
  })

  it('builds correct paths for array elements', () => {
    const node = makeNode([5, 6], '$')
    const result = evaluateNonFilterSelector({ kind: 'wildcard-selector', span }, node)
    expect(result[0]!.path).toBe('$[0]')
    expect(result[1]!.path).toBe('$[1]')
  })

  it('returns empty for an empty object', () => {
    const node = makeNode({})
    const result = evaluateNonFilterSelector({ kind: 'wildcard-selector', span }, node)
    expect(result).toHaveLength(0)
  })

  it('returns empty for an empty array', () => {
    const node = makeNode([])
    const result = evaluateNonFilterSelector({ kind: 'wildcard-selector', span }, node)
    expect(result).toHaveLength(0)
  })
})

describe('evaluateNonFilterSelector - slice-selector', () => {
  it('default slice (no args) returns all elements', () => {
    const node = makeNode([1, 2, 3, 4, 5])
    const result = evaluateNonFilterSelector({ kind: 'slice-selector', start: null, end: null, step: null, span }, node)
    expect(result.map((n) => n.value)).toEqual([1, 2, 3, 4, 5])
  })

  it('slice with start and end', () => {
    const node = makeNode([0, 1, 2, 3, 4])
    const result = evaluateNonFilterSelector({ kind: 'slice-selector', start: 1, end: 3, step: null, span }, node)
    expect(result.map((n) => n.value)).toEqual([1, 2])
  })

  it('slice with negative start counts from end', () => {
    const node = makeNode([0, 1, 2, 3, 4])
    const result = evaluateNonFilterSelector({ kind: 'slice-selector', start: -2, end: null, step: null, span }, node)
    expect(result.map((n) => n.value)).toEqual([3, 4])
  })

  it('slice with step 2 skips elements', () => {
    const node = makeNode([0, 1, 2, 3, 4])
    const result = evaluateNonFilterSelector({ kind: 'slice-selector', start: null, end: null, step: 2, span }, node)
    expect(result.map((n) => n.value)).toEqual([0, 2, 4])
  })

  it('slice with negative step reverses the traversal', () => {
    const node = makeNode([0, 1, 2, 3, 4])
    const result = evaluateNonFilterSelector({ kind: 'slice-selector', start: null, end: null, step: -1, span }, node)
    expect(result.map((n) => n.value)).toEqual([4, 3, 2, 1, 0])
  })

  it('slice with negative step and explicit start/end', () => {
    const node = makeNode([0, 1, 2, 3, 4])
    const result = evaluateNonFilterSelector({ kind: 'slice-selector', start: 3, end: 0, step: -1, span }, node)
    expect(result.map((n) => n.value)).toEqual([3, 2, 1])
  })

  it('returns empty when step is 0', () => {
    const node = makeNode([1, 2, 3])
    const result = evaluateNonFilterSelector({ kind: 'slice-selector', start: null, end: null, step: 0, span }, node)
    expect(result).toHaveLength(0)
  })

  it('returns empty when node value is not an array', () => {
    const node = makeNode({ a: 1 })
    const result = evaluateNonFilterSelector({ kind: 'slice-selector', start: null, end: null, step: null, span }, node)
    expect(result).toHaveLength(0)
  })

  it('builds correct index paths', () => {
    const node = makeNode([10, 20, 30], '$')
    const result = evaluateNonFilterSelector({ kind: 'slice-selector', start: null, end: null, step: null, span }, node)
    expect(result[0]!.path).toBe('$[0]')
    expect(result[1]!.path).toBe('$[1]')
    expect(result[2]!.path).toBe('$[2]')
  })

  it('slice end beyond array length is clamped', () => {
    const node = makeNode([0, 1, 2])
    const result = evaluateNonFilterSelector({ kind: 'slice-selector', start: 1, end: 100, step: null, span }, node)
    expect(result.map((n) => n.value)).toEqual([1, 2])
  })
})
