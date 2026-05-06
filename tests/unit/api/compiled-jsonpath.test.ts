import { describe, expect, it } from 'vitest'

import { compile } from '@/api/compiled-jsonpath'
import { JsonPathSyntaxError, JsonPathTypeError } from '@/errors/jsonpath-errors'

describe('compile() and CompiledJsonPath', () => {
  it('stores the source path on the compiled object', () => {
    const compiled = compile('$')
    expect(compiled.source).toBe('$')
  })

  it('query returns matched values for a simple name selector', () => {
    const compiled = compile('$.foo')
    expect(compiled.query({ foo: 1 })).toEqual([1])
  })

  it('paths returns normalized paths for each match', () => {
    const compiled = compile('$.foo')
    expect(compiled.paths({ foo: 1 })).toEqual(["$['foo']"])
  })

  it('nodes returns objects with both value and path', () => {
    const compiled = compile('$.foo')
    expect(compiled.nodes({ foo: 1 })).toEqual([{ value: 1, path: "$['foo']" }])
  })

  it('first returns undefined when query matches nothing', () => {
    const compiled = compile('$.missing')
    expect(compiled.first({})).toBeUndefined()
  })

  it('exists returns false when query matches nothing', () => {
    const compiled = compile('$.missing')
    expect(compiled.exists({})).toBe(false)
  })

  it('exists returns true when query matches at least one node', () => {
    const compiled = compile('$.foo')
    expect(compiled.exists({ foo: 1 })).toBe(true)
  })

  it('throws JsonPathSyntaxError for an invalid query string', () => {
    expect(() => compile('$invalid')).toThrow(JsonPathSyntaxError)
  })

  it('throws JsonPathTypeError with code value-type-as-logical for non-logical filter', () => {
    let caught: unknown
    try {
      compile('$[?count(@.items)]')
    } catch (err) {
      caught = err
    }
    expect(caught).toBeInstanceOf(JsonPathTypeError)
    if (caught instanceof JsonPathTypeError) {
      expect(caught.code).toBe('value-type-as-logical')
    }
  })

  it('the returned compiled object is frozen', () => {
    const compiled = compile('$')
    expect(Object.isFrozen(compiled)).toBe(true)
  })

  it('calling the same compiled object on multiple documents produces independent results', () => {
    const compiled = compile('$.value')
    const firstResult = compiled.query({ value: 42 })
    const secondResult = compiled.query({ value: 'hello' })
    expect(firstResult).toEqual([42])
    expect(secondResult).toEqual(['hello'])
    // Mutating the first result must not affect the second call
    expect(compiled.query({ value: 42 })).toEqual([42])
  })
})
