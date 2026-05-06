import { expectTypeOf } from 'expect-type'
import { describe, expect, it } from 'vitest'

import {
  isLogicalFalse,
  isLogicalTrue,
  isNodesType,
  isNothing,
  LogicalFalse,
  LogicalTrue,
  nodelistToValue,
  Nothing,
  type JsonPathFunctionArg,
  type JsonPathFunctionType,
  type LogicalType,
  type NodesType,
  type ValueType,
} from '@/functions/function-type-system'
import type { JsonValue } from '@/types/public-types'

describe('isLogicalTrue', () => {
  it('returns true for LogicalTrue', () => {
    expect(isLogicalTrue(LogicalTrue)).toBe(true)
  })

  it('returns false for LogicalFalse', () => {
    expect(isLogicalTrue(LogicalFalse)).toBe(false)
  })

  it('returns false for the boolean true', () => {
    expect(isLogicalTrue(true)).toBe(false)
  })
})

describe('isLogicalFalse', () => {
  it('returns true for LogicalFalse', () => {
    expect(isLogicalFalse(LogicalFalse)).toBe(true)
  })

  it('returns false for LogicalTrue', () => {
    expect(isLogicalFalse(LogicalTrue)).toBe(false)
  })

  it('returns false for the boolean false', () => {
    expect(isLogicalFalse(false)).toBe(false)
  })
})

describe('isNothing', () => {
  it('returns true for Nothing', () => {
    expect(isNothing(Nothing)).toBe(true)
  })

  it('returns false for null', () => {
    expect(isNothing(null)).toBe(false)
  })

  it('returns false for undefined cast as any', () => {
    expect(isNothing(undefined as unknown as JsonPathFunctionArg)).toBe(false)
  })
})

describe('isNodesType', () => {
  it('returns true for an empty array (treated as a nodelist)', () => {
    expect(isNodesType([])).toBe(true)
  })

  it('returns true for an array of JsonPathNode objects', () => {
    expect(isNodesType([{ value: 1, path: '$' }])).toBe(true)
  })

  it('returns false for a non-array sentinel', () => {
    expect(isNodesType(Nothing)).toBe(false)
    expect(isNodesType(LogicalTrue)).toBe(false)
    expect(isNodesType(LogicalFalse)).toBe(false)
  })

  it('returns false for a non-array JSON value', () => {
    expect(isNodesType(42)).toBe(false)
    expect(isNodesType('string')).toBe(false)
    expect(isNodesType(true)).toBe(false)
    expect(isNodesType(null)).toBe(false)
    expect(isNodesType({ value: 1, path: '$' })).toBe(false)
  })

  it('returns false for an array whose first element is null', () => {
    expect(isNodesType([null])).toBe(false)
  })

  it('returns false for an array whose first element is a primitive', () => {
    expect(isNodesType([42])).toBe(false)
    expect(isNodesType(['text'])).toBe(false)
    expect(isNodesType([true])).toBe(false)
  })

  it('returns false for a nested array (JsonValue[][])', () => {
    expect(isNodesType([[1, 2]])).toBe(false)
  })

  it('returns false for an object missing the path field', () => {
    expect(isNodesType([{ value: 1 } as unknown as { value: number; path: string }])).toBe(false)
  })

  it('returns false for an object whose path is not a string', () => {
    expect(isNodesType([{ value: 1, path: 42 } as unknown as { value: number; path: string }])).toBe(false)
  })
})

describe('nodelistToValue', () => {
  it('returns Nothing for an empty nodelist', () => {
    expect(nodelistToValue([])).toBe(Nothing)
  })

  it('returns the node value for a singleton nodelist', () => {
    expect(nodelistToValue([{ value: 7, path: '$' }])).toBe(7)
  })

  it('returns Nothing for a multi-element nodelist', () => {
    expect(
      nodelistToValue([
        { value: 'a', path: '$' },
        { value: 'b', path: "$['x']" },
      ])
    ).toBe(Nothing)
  })
})

describe('sentinel distinctness', () => {
  it('Nothing, LogicalTrue, LogicalFalse are mutually distinct symbols', () => {
    expect(Nothing).not.toBe(LogicalTrue)
    expect(Nothing).not.toBe(LogicalFalse)
    expect(LogicalTrue).not.toBe(LogicalFalse)
    expect(typeof Nothing).toBe('symbol')
    expect(typeof LogicalTrue).toBe('symbol')
    expect(typeof LogicalFalse).toBe('symbol')
  })
})

describe('type-level checks', () => {
  it('ValueType includes JsonValue and Nothing', () => {
    expectTypeOf<null>().toMatchTypeOf<ValueType>()
    expectTypeOf<string>().toMatchTypeOf<ValueType>()
    expectTypeOf<number>().toMatchTypeOf<ValueType>()
    expectTypeOf<boolean>().toMatchTypeOf<ValueType>()
    expectTypeOf<typeof Nothing>().toMatchTypeOf<ValueType>()
  })

  it('LogicalType includes LogicalTrue and LogicalFalse sentinels', () => {
    expectTypeOf<typeof LogicalTrue>().toMatchTypeOf<LogicalType>()
    expectTypeOf<typeof LogicalFalse>().toMatchTypeOf<LogicalType>()
  })

  it('NodesType is a readonly array of JsonPathNode', () => {
    expectTypeOf<NodesType>().toMatchTypeOf<readonly { value: JsonValue; path: string }[]>()
  })

  it('JsonPathFunctionType is a union of three string literals', () => {
    expectTypeOf<'ValueType'>().toMatchTypeOf<JsonPathFunctionType>()
    expectTypeOf<'LogicalType'>().toMatchTypeOf<JsonPathFunctionType>()
    expectTypeOf<'NodesType'>().toMatchTypeOf<JsonPathFunctionType>()
  })

  it('JsonPathFunctionArg is a union of all runtime values', () => {
    expectTypeOf<null>().toMatchTypeOf<JsonPathFunctionArg>()
    expectTypeOf<string>().toMatchTypeOf<JsonPathFunctionArg>()
    expectTypeOf<number>().toMatchTypeOf<JsonPathFunctionArg>()
    expectTypeOf<boolean>().toMatchTypeOf<JsonPathFunctionArg>()
    expectTypeOf<typeof Nothing>().toMatchTypeOf<JsonPathFunctionArg>()
    expectTypeOf<typeof LogicalTrue>().toMatchTypeOf<JsonPathFunctionArg>()
    expectTypeOf<typeof LogicalFalse>().toMatchTypeOf<JsonPathFunctionArg>()
    expectTypeOf<NodesType>().toMatchTypeOf<JsonPathFunctionArg>()
  })
})
