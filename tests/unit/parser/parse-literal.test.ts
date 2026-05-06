import { describe, expect, it } from 'vitest'

import type { LiteralNumber, LiteralString } from '@/ast/ast-nodes'
import { tokenizeQuery } from '@/lexer/tokenize-query'
import { parseLiteral } from '@/parser/parse-literal'
import { createParserState } from '@/parser/parser-state'

const parse = (input: string) => {
  const state = createParserState(input, tokenizeQuery(input))
  return parseLiteral(state)
}

const parseNumber = (input: string): LiteralNumber => {
  const node = parse(input)
  if (node.kind !== 'literal-number') {
    throw new Error(`expected literal-number, got ${node.kind}`)
  }
  return node
}

const parseString = (input: string): LiteralString => {
  const node = parse(input)
  if (node.kind !== 'literal-string') {
    throw new Error(`expected literal-string, got ${node.kind}`)
  }
  return node
}

describe('parseLiteral', () => {
  it('parses non-negative integer', () => {
    expect(parse('42')).toEqual({
      kind: 'literal-number',
      value: 42,
      span: { start: 0, end: 2 },
    })
  })

  it('parses negative integer', () => {
    expect(parse('-7')).toEqual({
      kind: 'literal-number',
      value: -7,
      span: { start: 0, end: 2 },
    })
  })

  it('parses decimal', () => {
    expect(parseNumber('3.14').value).toBe(3.14)
  })

  it('parses exponential', () => {
    expect(parseNumber('-2.5e-3').value).toBe(-0.0025)
  })

  it('parses double-quoted string with escapes', () => {
    expect(parse(`"a\\nb"`)).toEqual({
      kind: 'literal-string',
      value: 'a\nb',
      span: { start: 0, end: 6 },
    })
  })

  it('parses single-quoted string', () => {
    expect(parseString(`'hi'`).value).toBe('hi')
  })

  it('decodes \\uXXXX escapes', () => {
    expect(parseString(`"\\u00FF"`).value).toBe('ÿ')
  })

  it('decodes \\b \\f \\n \\r \\t \\/ \\\\ escapes', () => {
    expect(parseString(`"\\b\\f\\n\\r\\t\\/\\\\\\""`).value).toBe('\b\f\n\r\t/\\"')
  })

  it('parses true / false / null', () => {
    expect(parse('true')).toEqual({ kind: 'literal-true', span: { start: 0, end: 4 } })
    expect(parse('false')).toEqual({ kind: 'literal-false', span: { start: 0, end: 5 } })
    expect(parse('null')).toEqual({ kind: 'literal-null', span: { start: 0, end: 4 } })
  })
})
