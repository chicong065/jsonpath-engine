import { describe, expect, it } from 'vitest'

import * as PublicApi from '@/index'

describe('public API surface', () => {
  it('exports the expected named values', () => {
    expect(typeof PublicApi.query).toBe('function')
    expect(typeof PublicApi.paths).toBe('function')
    expect(typeof PublicApi.nodes).toBe('function')
    expect(typeof PublicApi.first).toBe('function')
    expect(typeof PublicApi.exists).toBe('function')
    expect(typeof PublicApi.compile).toBe('function')
    expect(typeof PublicApi.registerFunction).toBe('function')
    expect(typeof PublicApi.unregisterFunction).toBe('function')
    expect(typeof PublicApi.listFunctions).toBe('function')
    expect(typeof PublicApi.formatJsonPathError).toBe('function')
    expect(typeof PublicApi.JsonPathSyntaxError).toBe('function')
    expect(typeof PublicApi.JsonPathTypeError).toBe('function')
    expect(typeof PublicApi.JsonPathFunctionError).toBe('function')
    expect(typeof PublicApi.Nothing).toBe('symbol')
    expect(typeof PublicApi.LogicalTrue).toBe('symbol')
    expect(typeof PublicApi.LogicalFalse).toBe('symbol')
    expect(typeof PublicApi.isNothing).toBe('function')
    expect(typeof PublicApi.isLogicalTrue).toBe('function')
    expect(typeof PublicApi.isLogicalFalse).toBe('function')
    expect(typeof PublicApi.nodelistToValue).toBe('function')
    expect(typeof PublicApi.defineFunction).toBe('function')
  })

  it('end-to-end query against the RFC store fixture', () => {
    const document = {
      store: {
        book: [
          {
            category: 'reference',
            author: 'Nigel Rees',
            title: 'Sayings of the Century',
            price: 8.95,
          },
          { category: 'fiction', author: 'Evelyn Waugh', title: 'Sword of Honour', price: 12.99 },
          {
            category: 'fiction',
            author: 'Herman Melville',
            title: 'Moby Dick',
            isbn: '0-553-21311-3',
            price: 8.99,
          },
        ],
        bicycle: { color: 'red', price: 19.95 },
      },
    }
    expect(PublicApi.query(document, '$.store.book[*].title')).toEqual([
      'Sayings of the Century',
      'Sword of Honour',
      'Moby Dick',
    ])
    expect(PublicApi.query(document, '$.store.book[?@.price < 10].title')).toEqual([
      'Sayings of the Century',
      'Moby Dick',
    ])
    expect(PublicApi.query(document, '$..price')).toEqual([8.95, 12.99, 8.99, 19.95])
  })

  it('registerFunction and unregisterFunction round-trip', () => {
    const before = PublicApi.listFunctions()
    expect(before).toContain('length')
    PublicApi.registerFunction('starts_with', {
      argTypes: ['ValueType', 'ValueType'],
      resultType: 'LogicalType',
      evaluate(subject, prefix) {
        if (typeof subject !== 'string' || typeof prefix !== 'string') {
          return PublicApi.LogicalFalse
        }
        return subject.startsWith(prefix) ? PublicApi.LogicalTrue : PublicApi.LogicalFalse
      },
    })
    expect(PublicApi.listFunctions()).toContain('starts_with')
    expect(PublicApi.query([{ a: 'foobar' }], "$[?starts_with(@.a, 'foo')]")).toEqual([{ a: 'foobar' }])
    expect(PublicApi.unregisterFunction('starts_with')).toBe(true)
    expect(PublicApi.listFunctions()).not.toContain('starts_with')
  })

  it('compile then run reuses the AST', () => {
    const compiled = PublicApi.compile('$.foo')
    expect(compiled.query({ foo: 1 })).toEqual([1])
    expect(compiled.query({ foo: 'x' })).toEqual(['x'])
  })

  it('defineFunction narrows argument types and registers via registerFunction', () => {
    const endsWith = PublicApi.defineFunction({
      argTypes: ['ValueType', 'ValueType'] as const,
      resultType: 'LogicalType',
      evaluate(subject, suffix) {
        // subject and suffix are typed as ValueType, no manual narrowing needed
        if (typeof subject !== 'string' || typeof suffix !== 'string') {
          return PublicApi.LogicalFalse
        }
        return subject.endsWith(suffix) ? PublicApi.LogicalTrue : PublicApi.LogicalFalse
      },
    })
    PublicApi.registerFunction('ends_with', endsWith)
    expect(PublicApi.query([{ a: 'foobar' }, { a: 'hello' }], "$[?ends_with(@.a, 'bar')]")).toEqual([{ a: 'foobar' }])
    expect(PublicApi.unregisterFunction('ends_with')).toBe(true)
  })

  it('nodelistToValue and the runtime-type guards are usable from the public API', () => {
    expect(PublicApi.nodelistToValue([])).toBe(PublicApi.Nothing)
    expect(PublicApi.nodelistToValue([{ value: 7, path: '$' }])).toBe(7)
    expect(PublicApi.isNothing(PublicApi.Nothing)).toBe(true)
    expect(PublicApi.isLogicalTrue(PublicApi.LogicalTrue)).toBe(true)
    expect(PublicApi.isLogicalFalse(PublicApi.LogicalFalse)).toBe(true)
  })

  it('formatJsonPathError on a syntax error', () => {
    try {
      PublicApi.compile('$.foo[?(')
    } catch (caught) {
      if (caught instanceof PublicApi.JsonPathSyntaxError) {
        const formatted = PublicApi.formatJsonPathError(caught)
        expect(formatted).toContain('JsonPathSyntaxError')
        expect(formatted).toContain('$.foo[?(')
        return
      }
    }
    throw new Error('expected JsonPathSyntaxError')
  })
})
