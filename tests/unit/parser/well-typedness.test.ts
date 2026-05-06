import { describe, expect, it } from 'vitest'

import { JsonPathTypeError } from '@/errors/jsonpath-errors'
import { parseJsonpathQuery } from '@/parser/parse-jsonpath-query'

describe('well-typedness check (via parseJsonpathQuery)', () => {
  it('accepts $[?length(@.s) > 0] - LogicalType result in comparison is fine', () => {
    expect(() => parseJsonpathQuery('$[?length(@.s) > 0]')).not.toThrow()
  })

  it('rejects $[?count(@.items)] - count returns ValueType used as logical test', () => {
    expect(() => parseJsonpathQuery('$[?count(@.items)]')).toThrow(JsonPathTypeError)
    try {
      parseJsonpathQuery('$[?count(@.items)]')
    } catch (caught) {
      expect(caught).toBeInstanceOf(JsonPathTypeError)
      if (caught instanceof JsonPathTypeError) {
        expect(caught.code).toBe('value-type-as-logical')
      }
    }
  })

  it("accepts $[?match(@.s, 'foo')] - match returns LogicalType", () => {
    expect(() => parseJsonpathQuery("$[?match(@.s, 'foo')]")).not.toThrow()
  })

  it('rejects $[?unknownFn(@.s)] - unknown-function', () => {
    expect(() => parseJsonpathQuery('$[?unknownFn(@.s)]')).toThrow(JsonPathTypeError)
    try {
      parseJsonpathQuery('$[?unknownFn(@.s)]')
    } catch (caught) {
      expect(caught).toBeInstanceOf(JsonPathTypeError)
      if (caught instanceof JsonPathTypeError) {
        expect(caught.code).toBe('unknown-function')
      }
    }
  })

  it("rejects $[?length(@.s, 'extra')] - wrong-arg-count", () => {
    expect(() => parseJsonpathQuery("$[?length(@.s, 'extra')]")).toThrow(JsonPathTypeError)
    try {
      parseJsonpathQuery("$[?length(@.s, 'extra')]")
    } catch (caught) {
      expect(caught).toBeInstanceOf(JsonPathTypeError)
      if (caught instanceof JsonPathTypeError) {
        expect(caught.code).toBe('wrong-arg-count')
      }
    }
  })

  it('rejects $[?value(@.items)] - value returns ValueType used as logical test', () => {
    expect(() => parseJsonpathQuery('$[?value(@.items)]')).toThrow(JsonPathTypeError)
    try {
      parseJsonpathQuery('$[?value(@.items)]')
    } catch (caught) {
      expect(caught).toBeInstanceOf(JsonPathTypeError)
      if (caught instanceof JsonPathTypeError) {
        expect(caught.code).toBe('value-type-as-logical')
      }
    }
  })

  it("accepts $[?count(@.items) > 0] - count's ValueType result is fine in a comparison", () => {
    expect(() => parseJsonpathQuery('$[?count(@.items) > 0]')).not.toThrow()
  })

  it('accepts $.users[?@.name] - filter-query as test-expr is fine', () => {
    expect(() => parseJsonpathQuery('$.users[?@.name]')).not.toThrow()
  })

  it('accepts nested $[?length(value(@.items)) > 0] - value feeds length, length result compared', () => {
    expect(() => parseJsonpathQuery('$[?length(value(@.items)) > 0]')).not.toThrow()
  })

  it("rejects $[?startsWith(@.s, 'foo')] - unknown-function", () => {
    expect(() => parseJsonpathQuery("$[?startsWith(@.s, 'foo')]")).toThrow(JsonPathTypeError)
    try {
      parseJsonpathQuery("$[?startsWith(@.s, 'foo')]")
    } catch (caught) {
      expect(caught).toBeInstanceOf(JsonPathTypeError)
      if (caught instanceof JsonPathTypeError) {
        expect(caught.code).toBe('unknown-function')
      }
    }
  })
})
