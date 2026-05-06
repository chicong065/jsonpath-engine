import { describe, expect, it } from 'vitest'

import { tokenizeQuery } from '@/lexer/tokenize-query'
import { parseFilterQuery } from '@/parser/parse-filter-query'
import { createParserState } from '@/parser/parser-state'

const parse = (input: string) => {
  const state = createParserState(input, tokenizeQuery(input))
  return parseFilterQuery(state)
}

describe('parseFilterQuery', () => {
  it('parses $ as a root filter-query with no segments', () => {
    const node = parse('$')
    expect(node.kind).toBe('filter-query')
    expect(node.base).toBe('root')
    expect(node.segments).toHaveLength(0)
  })

  it('parses @ as a current filter-query with no segments', () => {
    const node = parse('@')
    expect(node.kind).toBe('filter-query')
    expect(node.base).toBe('current')
    expect(node.segments).toHaveLength(0)
  })

  it('parses @.foo with a child segment containing a name-selector', () => {
    const node = parse('@.foo')
    expect(node.kind).toBe('filter-query')
    expect(node.base).toBe('current')
    expect(node.segments).toHaveLength(1)
    const segment = node.segments[0]!
    expect(segment.kind).toBe('child-segment')
    if (segment.kind === 'child-segment') {
      expect(segment.selectors).toHaveLength(1)
      expect(segment.selectors[0]!.kind).toBe('name-selector')
      if (segment.selectors[0]!.kind === 'name-selector') {
        expect(segment.selectors[0]!.name).toBe('foo')
      }
    }
  })

  it('parses @.foo[0] with two child segments', () => {
    const node = parse('@.foo[0]')
    expect(node.kind).toBe('filter-query')
    expect(node.base).toBe('current')
    expect(node.segments).toHaveLength(2)
    expect(node.segments[0]!.kind).toBe('child-segment')
    expect(node.segments[1]!.kind).toBe('child-segment')
    const seg1 = node.segments[1]!
    if (seg1.kind === 'child-segment') {
      expect(seg1.selectors[0]!.kind).toBe('index-selector')
    }
  })

  it('parses @..foo with a descendant segment', () => {
    const node = parse('@..foo')
    expect(node.kind).toBe('filter-query')
    expect(node.base).toBe('current')
    expect(node.segments).toHaveLength(1)
    const segment = node.segments[0]!
    expect(segment.kind).toBe('descendant-segment')
    if (segment.kind === 'descendant-segment') {
      expect(segment.selectors[0]!.kind).toBe('name-selector')
    }
  })

  it('parses $..book[*] with descendant then child with wildcard', () => {
    const node = parse('$..book[*]')
    expect(node.kind).toBe('filter-query')
    expect(node.base).toBe('root')
    expect(node.segments).toHaveLength(2)
    const seg0 = node.segments[0]!
    expect(seg0.kind).toBe('descendant-segment')
    if (seg0.kind === 'descendant-segment') {
      expect(seg0.selectors[0]!.kind).toBe('name-selector')
    }
    const seg1 = node.segments[1]!
    expect(seg1.kind).toBe('child-segment')
    if (seg1.kind === 'child-segment') {
      expect(seg1.selectors[0]!.kind).toBe('wildcard-selector')
    }
  })

  it('parses @[?@.x == 1] with a child segment containing a filter selector', () => {
    const node = parse('@[?@.x == 1]')
    expect(node.kind).toBe('filter-query')
    expect(node.base).toBe('current')
    expect(node.segments).toHaveLength(1)
    const segment = node.segments[0]!
    expect(segment.kind).toBe('child-segment')
    if (segment.kind === 'child-segment') {
      expect(segment.selectors[0]!.kind).toBe('filter-selector')
    }
  })
})
