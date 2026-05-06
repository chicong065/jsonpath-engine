import { describe, expect, it } from 'vitest'

import { LogicalFalse, LogicalTrue, Nothing } from '@/functions/function-type-system'
import {
  bootstrapStandardFunctions,
  countFunction,
  lengthFunction,
  matchFunction,
  searchFunction,
  valueFunction,
} from '@/functions/standard-functions'

describe('lengthFunction', () => {
  it('returns Unicode code-point count for strings', () => {
    expect(lengthFunction.evaluate('abc')).toBe(3)
    expect(lengthFunction.evaluate('éé')).toBe(2)
    expect(lengthFunction.evaluate('')).toBe(0)
  })

  it('returns array length', () => {
    expect(lengthFunction.evaluate([1, 2, 3])).toBe(3)
    expect(lengthFunction.evaluate([])).toBe(0)
  })

  it('returns object key count', () => {
    expect(lengthFunction.evaluate({ a: 1, b: 2 })).toBe(2)
    expect(lengthFunction.evaluate({})).toBe(0)
  })

  it('returns Nothing for non-applicable types', () => {
    expect(lengthFunction.evaluate(42)).toBe(Nothing)
    expect(lengthFunction.evaluate(true)).toBe(Nothing)
    expect(lengthFunction.evaluate(null)).toBe(Nothing)
    expect(lengthFunction.evaluate(Nothing)).toBe(Nothing)
  })
})

describe('countFunction', () => {
  it('returns the size of a node list', () => {
    expect(
      countFunction.evaluate([
        { value: 1, path: '$[0]' },
        { value: 2, path: '$[1]' },
      ])
    ).toBe(2)
    expect(countFunction.evaluate([])).toBe(0)
  })
})

describe('valueFunction', () => {
  it('returns the value of a singleton node list', () => {
    expect(valueFunction.evaluate([{ value: 7, path: '$' }])).toBe(7)
  })

  it('returns Nothing for empty or multi-element node list', () => {
    expect(valueFunction.evaluate([])).toBe(Nothing)
    expect(
      valueFunction.evaluate([
        { value: 'a', path: '$[0]' },
        { value: 'b', path: '$[1]' },
      ])
    ).toBe(Nothing)
  })
})

describe('matchFunction', () => {
  it('requires a full string match', () => {
    expect(matchFunction.evaluate('foobar', 'foo.*')).toBe(LogicalTrue)
    expect(matchFunction.evaluate('foobar', 'foo')).toBe(LogicalFalse)
  })

  it('returns LogicalFalse for non-strings', () => {
    expect(matchFunction.evaluate(42, 'foo')).toBe(LogicalFalse)
    expect(matchFunction.evaluate('foo', 42)).toBe(LogicalFalse)
    expect(matchFunction.evaluate(Nothing, 'foo')).toBe(LogicalFalse)
  })

  it('returns LogicalFalse for an invalid pattern', () => {
    // Lazy quantifier suffix is forbidden by RFC 9485.
    expect(matchFunction.evaluate('foo', 'a+?')).toBe(LogicalFalse)
  })
})

describe('searchFunction', () => {
  it('matches anywhere in the string', () => {
    expect(searchFunction.evaluate('foobar', 'bar')).toBe(LogicalTrue)
    expect(searchFunction.evaluate('foobar', 'fox')).toBe(LogicalFalse)
  })

  it('returns LogicalFalse for non-strings', () => {
    expect(searchFunction.evaluate(42, 'bar')).toBe(LogicalFalse)
  })
})

describe('bootstrapStandardFunctions', () => {
  it('registers all five standard names', () => {
    const registered: string[] = []
    bootstrapStandardFunctions((name) => {
      registered.push(name)
    })
    expect(registered).toEqual(['length', 'count', 'value', 'match', 'search'])
  })
})
