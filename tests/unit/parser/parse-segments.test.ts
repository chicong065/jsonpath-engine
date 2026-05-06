import { describe, expect, it } from 'vitest'

import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { tokenizeQuery } from '@/lexer/tokenize-query'
import { parseSegmentOrNull } from '@/parser/parse-segments'
import { createParserState } from '@/parser/parser-state'

const parse = (input: string) => {
  const state = createParserState(input, tokenizeQuery(input))
  return parseSegmentOrNull(state)
}

describe('parseSegmentOrNull', () => {
  it('parses .foo as ChildSegment with one NameSelector', () => {
    const node = parse('.foo')
    expect(node).not.toBeNull()
    expect(node!.kind).toBe('child-segment')
    if (node!.kind === 'child-segment') {
      expect(node!.selectors).toHaveLength(1)
      expect(node!.selectors[0]!.kind).toBe('name-selector')
      if (node!.selectors[0]!.kind === 'name-selector') {
        expect(node!.selectors[0]!.name).toBe('foo')
      }
    }
  })

  it('parses .* as ChildSegment with one WildcardSelector', () => {
    const node = parse('.*')
    expect(node).not.toBeNull()
    expect(node!.kind).toBe('child-segment')
    if (node!.kind === 'child-segment') {
      expect(node!.selectors).toHaveLength(1)
      expect(node!.selectors[0]!.kind).toBe('wildcard-selector')
    }
  })

  it('parses [*] as ChildSegment with one WildcardSelector', () => {
    const node = parse('[*]')
    expect(node).not.toBeNull()
    expect(node!.kind).toBe('child-segment')
    if (node!.kind === 'child-segment') {
      expect(node!.selectors).toHaveLength(1)
      expect(node!.selectors[0]!.kind).toBe('wildcard-selector')
    }
  })

  it('parses [0] as ChildSegment with one IndexSelector', () => {
    const node = parse('[0]')
    expect(node).not.toBeNull()
    expect(node!.kind).toBe('child-segment')
    if (node!.kind === 'child-segment') {
      expect(node!.selectors).toHaveLength(1)
      expect(node!.selectors[0]!.kind).toBe('index-selector')
      if (node!.selectors[0]!.kind === 'index-selector') {
        expect(node!.selectors[0]!.index).toBe(0)
      }
    }
  })

  it("parses [1, 'foo', *] as ChildSegment with three selectors", () => {
    const node = parse("[1, 'foo', *]")
    expect(node).not.toBeNull()
    expect(node!.kind).toBe('child-segment')
    if (node!.kind === 'child-segment') {
      expect(node!.selectors).toHaveLength(3)
      expect(node!.selectors[0]!.kind).toBe('index-selector')
      expect(node!.selectors[1]!.kind).toBe('name-selector')
      expect(node!.selectors[2]!.kind).toBe('wildcard-selector')
    }
  })

  it('parses [?@.x == 1] as ChildSegment with one FilterSelector', () => {
    const node = parse('[?@.x == 1]')
    expect(node).not.toBeNull()
    expect(node!.kind).toBe('child-segment')
    if (node!.kind === 'child-segment') {
      expect(node!.selectors).toHaveLength(1)
      expect(node!.selectors[0]!.kind).toBe('filter-selector')
    }
  })

  it('parses ..foo as DescendantSegment with one NameSelector', () => {
    const node = parse('..foo')
    expect(node).not.toBeNull()
    expect(node!.kind).toBe('descendant-segment')
    if (node!.kind === 'descendant-segment') {
      expect(node!.selectors).toHaveLength(1)
      expect(node!.selectors[0]!.kind).toBe('name-selector')
      if (node!.selectors[0]!.kind === 'name-selector') {
        expect(node!.selectors[0]!.name).toBe('foo')
      }
    }
  })

  it("parses ..[*, 'a'] as DescendantSegment with two selectors", () => {
    const node = parse("..[*, 'a']")
    expect(node).not.toBeNull()
    expect(node!.kind).toBe('descendant-segment')
    if (node!.kind === 'descendant-segment') {
      expect(node!.selectors).toHaveLength(2)
      expect(node!.selectors[0]!.kind).toBe('wildcard-selector')
      expect(node!.selectors[1]!.kind).toBe('name-selector')
    }
  })

  it('throws empty-bracketed-selection for []', () => {
    expect(() => parse('[]')).toThrow(JsonPathSyntaxError)
    try {
      parse('[]')
    } catch (caught) {
      expect(caught).toBeInstanceOf(JsonPathSyntaxError)
      if (caught instanceof JsonPathSyntaxError) {
        expect(caught.code).toBe('empty-bracketed-selection')
      }
    }
  })

  it('throws a syntax error for trailing comma [1,]', () => {
    expect(() => parse('[1,]')).toThrow(JsonPathSyntaxError)
  })

  it('returns null for tokens that do not begin a segment (eof)', () => {
    const node = parse('')
    expect(node).toBeNull()
  })

  it('returns null for a token sequence that does not begin a segment ($)', () => {
    const state = createParserState('$', tokenizeQuery('$'))
    // consume the root-identifier so we can verify other tokens also return null
    const node = parseSegmentOrNull(state)
    expect(node).toBeNull()
  })
})
