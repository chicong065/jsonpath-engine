import { describe, expect, it } from 'vitest'

import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { tokenizeQuery } from '@/lexer/tokenize-query'
import { parseComparable } from '@/parser/parse-comparable'
import { createParserState } from '@/parser/parser-state'

const parse = (input: string) => {
  const state = createParserState(input, tokenizeQuery(input))
  return parseComparable(state)
}

describe('parseComparable', () => {
  it('parses a number literal', () => {
    const node = parse('42')
    expect(node.kind).toBe('literal-number')
    if (node.kind === 'literal-number') {
      expect(node.value).toBe(42)
    }
  })

  it('parses a string literal', () => {
    const node = parse('"hello"')
    expect(node.kind).toBe('literal-string')
    if (node.kind === 'literal-string') {
      expect(node.value).toBe('hello')
    }
  })

  it('parses true / false / null literals', () => {
    expect(parse('true').kind).toBe('literal-true')
    expect(parse('false').kind).toBe('literal-false')
    expect(parse('null').kind).toBe('literal-null')
  })

  it('parses a root singular-query', () => {
    const node = parse('$.foo')
    expect(node.kind).toBe('singular-query')
    if (node.kind === 'singular-query') {
      expect(node.base).toBe('root')
      expect(node.segments).toHaveLength(1)
      expect(node.segments[0]).toMatchObject({ kind: 'singular-name-segment', name: 'foo' })
    }
  })

  it('parses a current-node singular-query', () => {
    const node = parse('@.x')
    expect(node.kind).toBe('singular-query')
    if (node.kind === 'singular-query') {
      expect(node.base).toBe('current')
      expect(node.segments).toHaveLength(1)
    }
  })

  it('parses a function-expr by name followed by lparen', () => {
    const node = parse('length("a")')
    expect(node.kind).toBe('function-expr')
    if (node.kind === 'function-expr') {
      expect(node.name).toBe('length')
      expect(node.args).toHaveLength(1)
    }
  })

  it('rejects a bare wildcard token', () => {
    expect(() => parse('*')).toThrow(JsonPathSyntaxError)
  })

  it('rejects a bare slice token', () => {
    expect(() => parse('[1:3]')).toThrow(JsonPathSyntaxError)
  })
})
