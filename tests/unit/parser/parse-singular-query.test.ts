import { describe, it, expect } from 'vitest'

import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { tokenizeQuery } from '@/lexer/tokenize-query'
import { parseSingularQuery } from '@/parser/parse-singular-query'
import { createParserState } from '@/parser/parser-state'

const parse = (q: string) => parseSingularQuery(createParserState(q, tokenizeQuery(q)))

describe('parseSingularQuery', () => {
  it('parses absolute root-only query', () => {
    expect(parse('$')).toEqual({
      kind: 'singular-query',
      base: 'root',
      segments: [],
      span: { start: 0, end: 1 },
    })
  })

  it('parses relative current-only query', () => {
    expect(parse('@')).toEqual({
      kind: 'singular-query',
      base: 'current',
      segments: [],
      span: { start: 0, end: 1 },
    })
  })

  it('parses dot-name shorthand chain', () => {
    expect(parse('$.foo.bar')).toEqual({
      kind: 'singular-query',
      base: 'root',
      segments: [
        { kind: 'singular-name-segment', name: 'foo', span: { start: 1, end: 5 } },
        { kind: 'singular-name-segment', name: 'bar', span: { start: 5, end: 9 } },
      ],
      span: { start: 0, end: 9 },
    })
  })

  it('parses bracketed name segments', () => {
    expect(parse('$[\'foo\']["bar"]').segments).toEqual([
      { kind: 'singular-name-segment', name: 'foo', span: { start: 1, end: 8 } },
      { kind: 'singular-name-segment', name: 'bar', span: { start: 8, end: 15 } },
    ])
  })

  it('parses index segments including negative', () => {
    expect(parse('@[0][-1]').segments).toEqual([
      { kind: 'singular-index-segment', index: 0, span: { start: 1, end: 4 } },
      { kind: 'singular-index-segment', index: -1, span: { start: 4, end: 8 } },
    ])
  })

  it('rejects wildcard inside singular query', () => {
    expect(() => parse('$.*')).toThrow(JsonPathSyntaxError)
    expect(() => parse('$[*]')).toThrow(JsonPathSyntaxError)
  })

  it('rejects slice inside singular query', () => {
    expect(() => parse('$[0:2]')).toThrow(JsonPathSyntaxError)
  })

  it('rejects descendant segment', () => {
    expect(() => parse('$..foo')).toThrow(JsonPathSyntaxError)
  })
})
