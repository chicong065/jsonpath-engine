import { describe, it, expect } from 'vitest'

import {
  JsonPathSyntaxError,
  JsonPathTypeError,
  JsonPathFunctionError,
  formatJsonPathError,
} from '@/errors/jsonpath-errors'

describe('JsonPathSyntaxError', () => {
  it('constructs with query, span, and code', () => {
    const err = new JsonPathSyntaxError("unexpected character ')'", {
      query: '$.foo[?)]',
      start: 7,
      end: 8,
      code: 'unexpected-character',
    })
    expect(err.message).toBe("unexpected character ')'")
    expect(err.query).toBe('$.foo[?)]')
    expect(err.start).toBe(7)
    expect(err.end).toBe(8)
    expect(err.code).toBe('unexpected-character')
    expect(err.name).toBe('JsonPathSyntaxError')
  })

  it('is an instance of SyntaxError', () => {
    const err = new JsonPathSyntaxError('x', {
      query: '',
      start: 0,
      end: 0,
      code: 'trailing-input',
    })
    expect(err instanceof SyntaxError).toBe(true)
    expect(err instanceof JsonPathSyntaxError).toBe(true)
  })
})

describe('JsonPathTypeError', () => {
  it('constructs and carries fields', () => {
    const err = new JsonPathTypeError("unknown function 'foo'", {
      query: '$[?foo()]',
      start: 3,
      end: 6,
      code: 'unknown-function',
    })
    expect(err.message).toBe("unknown function 'foo'")
    expect(err.code).toBe('unknown-function')
    expect(err.name).toBe('JsonPathTypeError')
    expect(err instanceof TypeError).toBe(true)
  })
})

describe('JsonPathFunctionError', () => {
  it('constructs with functionName and code', () => {
    const err = new JsonPathFunctionError("name 'length' is reserved", {
      functionName: 'length',
      code: 'reserved-function-name',
    })
    expect(err.functionName).toBe('length')
    expect(err.code).toBe('reserved-function-name')
    expect(err.name).toBe('JsonPathFunctionError')
  })

  it('supports cause', () => {
    const inner = new Error('kaboom')
    const err = new JsonPathFunctionError('ext threw', {
      functionName: 'myFn',
      code: 'invalid-extension-shape',
      cause: inner,
    })
    expect(err.cause).toBe(inner)
  })
})

describe('formatJsonPathError', () => {
  it('renders a multi-line caret display for a syntax error', () => {
    const err = new JsonPathSyntaxError("unexpected character ')'", {
      query: '$.foo[?)]',
      start: 7,
      end: 8,
      code: 'unexpected-character',
    })
    expect(formatJsonPathError(err)).toBe(
      [
        "JsonPathSyntaxError [unexpected-character]: unexpected character ')'",
        '  1 | $.foo[?)]',
        '    |        ^',
      ].join('\n')
    )
  })

  it('uses an arrow span when end is greater than start+1', () => {
    const err = new JsonPathTypeError("unknown function 'foo'", {
      query: '$[?foo()]',
      start: 3,
      end: 6,
      code: 'unknown-function',
    })
    expect(formatJsonPathError(err)).toBe(
      ["JsonPathTypeError [unknown-function]: unknown function 'foo'", '  1 | $[?foo()]', '    |    ^^^'].join('\n')
    )
  })
})
