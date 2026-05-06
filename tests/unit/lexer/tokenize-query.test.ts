import { describe, it, expect } from 'vitest'

import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { tokenizeQuery } from '@/lexer/tokenize-query'

const makeToken = (kind: string, text: string, start: number, end: number) => ({
  kind,
  text,
  start,
  end,
})

describe('tokenizeQuery', () => {
  it('emits a single eof for empty input', () => {
    expect(tokenizeQuery('')).toEqual([makeToken('eof', '', 0, 0)])
  })

  it('tokenizes the root identifier', () => {
    expect(tokenizeQuery('$')).toEqual([makeToken('root-identifier', '$', 0, 1), makeToken('eof', '', 1, 1)])
  })

  it('tokenizes the current-node identifier', () => {
    expect(tokenizeQuery('@')).toEqual([makeToken('current-node-identifier', '@', 0, 1), makeToken('eof', '', 1, 1)])
  })

  it('distinguishes dot from dot-dot', () => {
    expect(tokenizeQuery('.')).toEqual([makeToken('dot', '.', 0, 1), makeToken('eof', '', 1, 1)])
    expect(tokenizeQuery('..')).toEqual([makeToken('dot-dot', '..', 0, 2), makeToken('eof', '', 2, 2)])
  })

  it('emits all bracket and operator tokens', () => {
    expect(tokenizeQuery('[](),:*?!').map((x) => x.kind)).toEqual([
      'lbracket',
      'rbracket',
      'lparen',
      'rparen',
      'comma',
      'colon',
      'star',
      'question',
      'bang',
      'eof',
    ])
  })

  it('rejects curly braces', () => {
    expect(() => tokenizeQuery('{')).toThrow(JsonPathSyntaxError)
    expect(() => tokenizeQuery('}')).toThrow(JsonPathSyntaxError)
  })

  it('emits two-character operators eq-eq, bang-eq, le, ge', () => {
    expect(tokenizeQuery('== != <= >=').map((x) => x.kind)).toEqual([
      'eq-eq',
      'whitespace',
      'bang-eq',
      'whitespace',
      'le',
      'whitespace',
      'ge',
      'eof',
    ])
  })

  it('emits and-and and or-or', () => {
    expect(tokenizeQuery('&& ||').map((x) => x.kind)).toEqual(['and-and', 'whitespace', 'or-or', 'eof'])
  })

  it('recognizes true, false, null as keywords', () => {
    expect(tokenizeQuery('true false null').map((x) => x.kind)).toEqual([
      'true',
      'whitespace',
      'false',
      'whitespace',
      'null',
      'eof',
    ])
  })

  it('recognizes member-name-shorthand and function names as `name`', () => {
    expect(tokenizeQuery('foo bar123 _x').map((x) => [x.kind, x.text])).toEqual([
      ['name', 'foo'],
      ['whitespace', ' '],
      ['name', 'bar123'],
      ['whitespace', ' '],
      ['name', '_x'],
      ['eof', ''],
    ])
  })

  it('tokenizes a single-quoted string', () => {
    const out = tokenizeQuery(`'abc'`)
    expect(out[0]).toEqual({
      kind: 'string-literal',
      text: `'abc'`,
      start: 0,
      end: 5,
    })
  })

  it('tokenizes a double-quoted string', () => {
    const out = tokenizeQuery(`"abc"`)
    expect(out[0]).toEqual({
      kind: 'string-literal',
      text: `"abc"`,
      start: 0,
      end: 5,
    })
  })

  it('accepts the spec-allowed escapes inside strings', () => {
    const out = tokenizeQuery(`"a\\b\\f\\n\\r\\t\\/\\\\\\"\\u00FF"`)
    expect(out[0]?.kind).toBe('string-literal')
  })

  it('throws for an unterminated string', () => {
    expect(() => tokenizeQuery(`"abc`)).toThrow(JsonPathSyntaxError)
  })

  it('throws for an invalid escape', () => {
    expect(() => tokenizeQuery(`"a\\xZZ"`)).toThrow(JsonPathSyntaxError)
  })

  it('tokenizes integers including negative', () => {
    expect(tokenizeQuery('0').map((x) => x.kind)).toEqual(['number-literal', 'eof'])
    expect(tokenizeQuery('42').map((x) => x.kind)).toEqual(['number-literal', 'eof'])
    expect(tokenizeQuery('-7').map((x) => x.kind)).toEqual(['number-literal', 'eof'])
  })

  it('tokenizes decimals and exponents', () => {
    expect(tokenizeQuery('3.14').map((x) => x.kind)).toEqual(['number-literal', 'eof'])
    expect(tokenizeQuery('1e10').map((x) => x.kind)).toEqual(['number-literal', 'eof'])
    expect(tokenizeQuery('-2.5e-3').map((x) => x.kind)).toEqual(['number-literal', 'eof'])
  })

  it('throws on a leading zero', () => {
    expect(() => tokenizeQuery('01')).toThrow(JsonPathSyntaxError)
  })

  it('throws on a leading plus', () => {
    expect(() => tokenizeQuery('+3')).toThrow(JsonPathSyntaxError)
  })

  it('emits whitespace tokens', () => {
    expect(tokenizeQuery('  ').map((x) => x.kind)).toEqual(['whitespace', 'eof'])
    expect(tokenizeQuery('\t\n').map((x) => x.kind)).toEqual(['whitespace', 'eof'])
  })

  it('throws on an unexpected character', () => {
    expect(() => tokenizeQuery('$ #')).toThrow(JsonPathSyntaxError)
  })

  it('tokenizes a realistic compound query', () => {
    const out = tokenizeQuery(`$.store.book[?@.price < 10].title`)
    expect(out.map((x) => x.kind)).toEqual([
      'root-identifier',
      'dot',
      'name',
      'dot',
      'name',
      'lbracket',
      'question',
      'current-node-identifier',
      'dot',
      'name',
      'whitespace',
      'lt',
      'whitespace',
      'number-literal',
      'rbracket',
      'dot',
      'name',
      'eof',
    ])
  })
})
