import { describe, expect, it } from 'vitest'

import { exists, first, nodes, paths, query } from '@/api/functional-helpers'

const sampleDocument = { foo: 42, bar: 'hello', nested: { value: true } }

describe('query()', () => {
  it('returns matched values for a simple name selector', () => {
    expect(query({ foo: 1 }, '$.foo')).toEqual([1])
  })

  it('returns an empty array when no nodes match', () => {
    expect(query({}, '$.missing')).toEqual([])
  })

  it('returns all array elements for a wildcard', () => {
    expect(query([1, 2, 3], '$[*]')).toEqual([1, 2, 3])
  })
})

describe('paths()', () => {
  it('returns normalized paths for each match', () => {
    expect(paths({ foo: 1 }, '$.foo')).toEqual(["$['foo']"])
  })

  it('returns an empty array when no nodes match', () => {
    expect(paths({}, '$.missing')).toEqual([])
  })

  it('returns multiple paths for wildcard matches', () => {
    const result = paths({ a: 1, b: 2 }, '$.*')
    expect(result).toHaveLength(2)
    result.forEach((normalized) => {
      expect(normalized).toMatch(/^\$\['.+'\]$/)
    })
  })
})

describe('nodes()', () => {
  it('returns node objects with both value and path', () => {
    expect(nodes({ foo: 1 }, '$.foo')).toEqual([{ value: 1, path: "$['foo']" }])
  })

  it('returns an empty array when no nodes match', () => {
    expect(nodes({}, '$.missing')).toEqual([])
  })

  it('each node has a value and a path property', () => {
    const result = nodes(sampleDocument, '$.foo')
    expect(result[0]).toHaveProperty('value')
    expect(result[0]).toHaveProperty('path')
  })
})

describe('first()', () => {
  it('returns the first matched value', () => {
    expect(first({ foo: 99 }, '$.foo')).toBe(99)
  })

  it('returns undefined when no nodes match', () => {
    expect(first({}, '$.missing')).toBeUndefined()
  })

  it('returns only the first element from a wildcard match', () => {
    const result = first([10, 20, 30], '$[*]')
    expect(result).toBe(10)
  })
})

describe('exists()', () => {
  it('returns true when at least one node matches', () => {
    expect(exists({ foo: 1 }, '$.foo')).toBe(true)
  })

  it('returns false when no nodes match', () => {
    expect(exists({}, '$.missing')).toBe(false)
  })

  it('returns true for a wildcard that matches multiple nodes', () => {
    expect(exists([1, 2, 3], '$[*]')).toBe(true)
  })

  it('returns false for a wildcard against an empty array', () => {
    expect(exists([], '$[*]')).toBe(false)
  })
})
