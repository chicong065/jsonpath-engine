import { describe, expect, it } from 'vitest'

import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { tokenizeQuery } from '@/lexer/tokenize-query'
import { parseSelector } from '@/parser/parse-selectors'
import { createParserState } from '@/parser/parser-state'

const parse = (input: string) => {
  const state = createParserState(input, tokenizeQuery(input))
  return parseSelector(state)
}

describe('parseSelector', () => {
  it('parses \'foo\' as NameSelector with name: "foo"', () => {
    const node = parse("'foo'")
    expect(node.kind).toBe('name-selector')
    if (node.kind === 'name-selector') {
      expect(node.name).toBe('foo')
    }
  })

  it('parses 42 as IndexSelector with index: 42', () => {
    const node = parse('42')
    expect(node.kind).toBe('index-selector')
    if (node.kind === 'index-selector') {
      expect(node.index).toBe(42)
    }
  })

  it('parses -1 as IndexSelector with index: -1', () => {
    const node = parse('-1')
    expect(node.kind).toBe('index-selector')
    if (node.kind === 'index-selector') {
      expect(node.index).toBe(-1)
    }
  })

  it('parses * as WildcardSelector', () => {
    const node = parse('*')
    expect(node.kind).toBe('wildcard-selector')
  })

  it('parses 1:3 as SliceSelector with { start: 1, end: 3, step: null }', () => {
    const node = parse('1:3')
    expect(node.kind).toBe('slice-selector')
    if (node.kind === 'slice-selector') {
      expect(node.start).toBe(1)
      expect(node.end).toBe(3)
      expect(node.step).toBeNull()
    }
  })

  it('parses :3 as SliceSelector with { start: null, end: 3, step: null }', () => {
    const node = parse(':3')
    expect(node.kind).toBe('slice-selector')
    if (node.kind === 'slice-selector') {
      expect(node.start).toBeNull()
      expect(node.end).toBe(3)
      expect(node.step).toBeNull()
    }
  })

  it('parses 1: as SliceSelector with { start: 1, end: null, step: null }', () => {
    const node = parse('1:')
    expect(node.kind).toBe('slice-selector')
    if (node.kind === 'slice-selector') {
      expect(node.start).toBe(1)
      expect(node.end).toBeNull()
      expect(node.step).toBeNull()
    }
  })

  it('parses ::2 as SliceSelector with { start: null, end: null, step: 2 }', () => {
    const node = parse('::2')
    expect(node.kind).toBe('slice-selector')
    if (node.kind === 'slice-selector') {
      expect(node.start).toBeNull()
      expect(node.end).toBeNull()
      expect(node.step).toBe(2)
    }
  })

  it('parses ::-1 as SliceSelector with { start: null, end: null, step: -1 }', () => {
    const node = parse('::-1')
    expect(node.kind).toBe('slice-selector')
    if (node.kind === 'slice-selector') {
      expect(node.start).toBeNull()
      expect(node.end).toBeNull()
      expect(node.step).toBe(-1)
    }
  })

  it('parses ?@.x == 1 as FilterSelector containing a logical-or-expr', () => {
    const node = parse('?@.x == 1')
    expect(node.kind).toBe('filter-selector')
    if (node.kind === 'filter-selector') {
      expect(node.expr.kind).toBe('logical-or-expr')
    }
  })

  it('throws expected-selector for an unrecognized token', () => {
    // Use a token the lexer produces but parseSelector does not handle (e.g., root-identifier $)
    expect(() => parse('$')).toThrow(JsonPathSyntaxError)
    try {
      parse('$')
    } catch (caught) {
      expect(caught).toBeInstanceOf(JsonPathSyntaxError)
      if (caught instanceof JsonPathSyntaxError) {
        expect(caught.code).toBe('expected-selector')
      }
    }
  })
})
