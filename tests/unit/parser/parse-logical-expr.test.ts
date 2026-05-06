import { describe, expect, it } from 'vitest'

import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { tokenizeQuery } from '@/lexer/tokenize-query'
import { parseLogicalOrExpr } from '@/parser/parse-logical-expr'
import { createParserState } from '@/parser/parser-state'

const parse = (input: string) => {
  const state = createParserState(input, tokenizeQuery(input))
  return parseLogicalOrExpr(state)
}

describe('parseLogicalOrExpr', () => {
  it('parses @.x == 1 as LogicalOrExpr with one ComparisonExpr', () => {
    const node = parse('@.x == 1')
    expect(node.kind).toBe('logical-or-expr')
    expect(node.operands).toHaveLength(1)
    const andExpr = node.operands[0]!
    expect(andExpr.kind).toBe('logical-and-expr')
    expect(andExpr.operands).toHaveLength(1)
    const basic = andExpr.operands[0]!
    expect(basic.kind).toBe('comparison-expr')
  })

  it('parses @.x == 1 && @.y == 2 with two and-operands', () => {
    const node = parse('@.x == 1 && @.y == 2')
    expect(node.operands).toHaveLength(1)
    const andExpr = node.operands[0]!
    expect(andExpr.operands).toHaveLength(2)
    expect(andExpr.operands[0]!.kind).toBe('comparison-expr')
    expect(andExpr.operands[1]!.kind).toBe('comparison-expr')
  })

  it('parses @.x == 1 || @.y == 2 && @.z == 3 with && binding tighter than ||', () => {
    const node = parse('@.x == 1 || @.y == 2 && @.z == 3')
    expect(node.kind).toBe('logical-or-expr')
    expect(node.operands).toHaveLength(2)
    const firstAnd = node.operands[0]!
    expect(firstAnd.operands).toHaveLength(1)
    const secondAnd = node.operands[1]!
    expect(secondAnd.operands).toHaveLength(2)
  })

  it('parses !(@.x) as a ParenExpr with negated: true', () => {
    const node = parse('!(@.x)')
    expect(node.operands).toHaveLength(1)
    const andExpr = node.operands[0]!
    expect(andExpr.operands).toHaveLength(1)
    const basic = andExpr.operands[0]!
    expect(basic.kind).toBe('paren-expr')
    if (basic.kind === 'paren-expr') {
      expect(basic.negated).toBe(true)
    }
  })

  it('parses !@.x as a TestExpr with negated: true', () => {
    const node = parse('!@.x')
    expect(node.operands).toHaveLength(1)
    const andExpr = node.operands[0]!
    expect(andExpr.operands).toHaveLength(1)
    const basic = andExpr.operands[0]!
    expect(basic.kind).toBe('test-expr')
    if (basic.kind === 'test-expr') {
      expect(basic.negated).toBe(true)
    }
  })

  it('parses (@.x || @.y) && @.z with paren-expr forcing grouping', () => {
    const node = parse('(@.x || @.y) && @.z')
    expect(node.operands).toHaveLength(1)
    const andExpr = node.operands[0]!
    expect(andExpr.operands).toHaveLength(2)
    const first = andExpr.operands[0]!
    expect(first.kind).toBe('paren-expr')
    if (first.kind === 'paren-expr') {
      expect(first.negated).toBe(false)
      expect(first.inner.operands).toHaveLength(2)
    }
    const second = andExpr.operands[1]!
    expect(second.kind).toBe('test-expr')
  })

  it('raises a syntax error for a bare literal at the start', () => {
    expect(() => parse('1')).toThrow(JsonPathSyntaxError)
  })

  it('parses @.x alone as a TestExpr (existence test)', () => {
    const node = parse('@.x')
    expect(node.operands).toHaveLength(1)
    const andExpr = node.operands[0]!
    expect(andExpr.operands).toHaveLength(1)
    const basic = andExpr.operands[0]!
    expect(basic.kind).toBe('test-expr')
  })

  it('parses length(@) as a TestExpr wrapping a FunctionExpr', () => {
    const node = parse('length(@)')
    expect(node.operands[0]!.operands[0]!.kind).toBe('test-expr')
  })

  it('parses length(@) == 3 as a ComparisonExpr', () => {
    const node = parse('length(@) == 3')
    expect(node.operands[0]!.operands[0]!.kind).toBe('comparison-expr')
  })
})
