import { describe, it, expect } from 'vitest'

import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { tokenizeQuery } from '@/lexer/tokenize-query'
import { createParserState, peek, peekAt, advance, expectKind, skipWhitespace } from '@/parser/parser-state'

const make = (q: string) => createParserState(q, tokenizeQuery(q))

describe('parser-state', () => {
  it('peek returns the current non-whitespace token', () => {
    const state = make('$.foo')
    expect(peek(state).kind).toBe('root-identifier')
  })

  it('advance moves the cursor', () => {
    const state = make('$.foo')
    advance(state)
    skipWhitespace(state)
    expect(peek(state).kind).toBe('dot')
  })

  it('expectKind throws on mismatch', () => {
    const state = make('$')
    expect(() => expectKind(state, 'lbracket', "expected '['")).toThrow(JsonPathSyntaxError)
  })

  it('peekAt looks ahead past whitespace', () => {
    const state = make('$ . foo')
    expect(peekAt(state, 0).kind).toBe('root-identifier')
    expect(peekAt(state, 1).kind).toBe('dot')
    expect(peekAt(state, 2).kind).toBe('name')
  })
})
