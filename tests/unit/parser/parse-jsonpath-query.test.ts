import { describe, expect, it } from 'vitest'

import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { parseJsonpathQuery } from '@/parser/parse-jsonpath-query'

describe('parseJsonpathQuery', () => {
  it('parses $ as JsonpathQuery with empty segments', () => {
    const node = parseJsonpathQuery('$')
    expect(node.kind).toBe('jsonpath-query')
    expect(node.segments).toHaveLength(0)
    expect(node.span.start).toBe(0)
  })

  it('parses $.foo with one ChildSegment containing one NameSelector', () => {
    const node = parseJsonpathQuery('$.foo')
    expect(node.kind).toBe('jsonpath-query')
    expect(node.segments).toHaveLength(1)
    const segment = node.segments[0]!
    expect(segment.kind).toBe('child-segment')
    if (segment.kind === 'child-segment') {
      expect(segment.selectors).toHaveLength(1)
      expect(segment.selectors[0]!.kind).toBe('name-selector')
    }
  })

  it('parses $.store.book[*].title with four segments', () => {
    const node = parseJsonpathQuery('$.store.book[*].title')
    expect(node.kind).toBe('jsonpath-query')
    expect(node.segments).toHaveLength(4)
    expect(node.segments[0]!.kind).toBe('child-segment') // .store
    expect(node.segments[1]!.kind).toBe('child-segment') // .book
    expect(node.segments[2]!.kind).toBe('child-segment') // [*]
    expect(node.segments[3]!.kind).toBe('child-segment') // .title
  })

  it('parses $..book[?@.price < 10] with a descendant segment then a child segment with a filter selector', () => {
    const node = parseJsonpathQuery('$..book[?@.price < 10]')
    expect(node.kind).toBe('jsonpath-query')
    expect(node.segments).toHaveLength(2)
    expect(node.segments[0]!.kind).toBe('descendant-segment')
    expect(node.segments[1]!.kind).toBe('child-segment')
    const childSeg = node.segments[1]!
    if (childSeg.kind === 'child-segment') {
      expect(childSeg.selectors).toHaveLength(1)
      expect(childSeg.selectors[0]!.kind).toBe('filter-selector')
    }
  })

  it('throws trailing-input for $.foo $', () => {
    expect(() => parseJsonpathQuery('$.foo $')).toThrow(JsonPathSyntaxError)
    try {
      parseJsonpathQuery('$.foo $')
    } catch (caught) {
      expect(caught).toBeInstanceOf(JsonPathSyntaxError)
      if (caught instanceof JsonPathSyntaxError) {
        expect(caught.code).toBe('trailing-input')
      }
    }
  })

  it('throws expected-segment for a query missing the leading $ (such as .foo)', () => {
    expect(() => parseJsonpathQuery('.foo')).toThrow(JsonPathSyntaxError)
    try {
      parseJsonpathQuery('.foo')
    } catch (caught) {
      expect(caught).toBeInstanceOf(JsonPathSyntaxError)
      if (caught instanceof JsonPathSyntaxError) {
        expect(caught.code).toBe('expected-segment')
      }
    }
  })

  it('span starts at 0 and ends at the position after the last segment', () => {
    const node = parseJsonpathQuery('$.foo')
    expect(node.span.start).toBe(0)
    expect(node.span.end).toBe(5)
  })
})
