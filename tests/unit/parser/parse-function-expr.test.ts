import { describe, expect, it } from 'vitest'

import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { tokenizeQuery } from '@/lexer/tokenize-query'
import { parseFunctionExpr } from '@/parser/parse-function-expr'
import { createParserState } from '@/parser/parser-state'

const parse = (input: string) => {
  const state = createParserState(input, tokenizeQuery(input))
  return parseFunctionExpr(state)
}

describe('parseFunctionExpr (initial)', () => {
  it('parses a function with one numeric literal argument', () => {
    const node = parse('length(42)')
    expect(node.kind).toBe('function-expr')
    expect(node.name).toBe('length')
    expect(node.args).toHaveLength(1)
    expect(node.args[0]).toEqual({ kind: 'literal-number', value: 42, span: { start: 7, end: 9 } })
  })

  it('parses a function with two string literal arguments', () => {
    const node = parse('match("foo", "bar")')
    expect(node.kind).toBe('function-expr')
    expect(node.name).toBe('match')
    expect(node.args).toHaveLength(2)
    expect(node.args[0]).toMatchObject({ kind: 'literal-string', value: 'foo' })
    expect(node.args[1]).toMatchObject({ kind: 'literal-string', value: 'bar' })
  })

  it('parses a function with a stub filter-query argument (root only, no segments)', () => {
    const node = parse('length($)')
    expect(node.kind).toBe('function-expr')
    expect(node.name).toBe('length')
    expect(node.args).toHaveLength(1)
    const arg = node.args[0]!
    expect(arg.kind).toBe('filter-query')
    if (arg.kind === 'filter-query') {
      expect(arg.base).toBe('root')
      expect(arg.segments).toHaveLength(0)
    }
  })

  it('parses a function with a stub filter-query argument (current-node only, no segments)', () => {
    const node = parse('length(@)')
    expect(node.kind).toBe('function-expr')
    expect(node.name).toBe('length')
    expect(node.args).toHaveLength(1)
    const arg = node.args[0]!
    expect(arg.kind).toBe('filter-query')
    if (arg.kind === 'filter-query') {
      expect(arg.base).toBe('current')
      expect(arg.segments).toHaveLength(0)
    }
  })

  it('parses a function with an empty argument list', () => {
    const node = parse('f()')
    expect(node.kind).toBe('function-expr')
    expect(node.name).toBe('f')
    expect(node.args).toHaveLength(0)
  })

  it('rejects trailing comma after last argument', () => {
    expect(() => parse('length(42,)')).toThrow(JsonPathSyntaxError)
  })

  it('parses an uppercase function name syntactically without error', () => {
    const node = parse('STARTSWITH()')
    expect(node.kind).toBe('function-expr')
    expect(node.name).toBe('STARTSWITH')
    expect(node.args).toHaveLength(0)
  })

  it('records correct span covering name through closing paren', () => {
    const node = parse('length(42)')
    expect(node.span.start).toBe(0)
    expect(node.span.end).toBe(10)
  })

  it('parses a filter-query argument with a wildcard selector', () => {
    const node = parse('length(@.items[*])')
    expect(node.kind).toBe('function-expr')
    expect(node.name).toBe('length')
    expect(node.args).toHaveLength(1)
    const arg = node.args[0]!
    expect(arg.kind).toBe('filter-query')
    if (arg.kind === 'filter-query') {
      expect(arg.base).toBe('current')
      expect(arg.segments).toHaveLength(2)
      const seg1 = arg.segments[1]!
      if (seg1.kind === 'child-segment') {
        expect(seg1.selectors[0]!.kind).toBe('wildcard-selector')
      }
    }
  })
})

describe('parseFunctionExpr (full argument parser, Task 24)', () => {
  it('parses count(@.items) with a bare FilterQuery argument', () => {
    const node = parse('count(@.items)')
    expect(node.kind).toBe('function-expr')
    expect(node.name).toBe('count')
    expect(node.args).toHaveLength(1)
    const arg = node.args[0]!
    expect(arg.kind).toBe('filter-query')
    if (arg.kind === 'filter-query') {
      expect(arg.segments).toHaveLength(1)
    }
  })

  it('parses length(@.x || @.y) with a LogicalOrExpr argument', () => {
    const node = parse('length(@.x || @.y)')
    expect(node.kind).toBe('function-expr')
    expect(node.name).toBe('length')
    expect(node.args).toHaveLength(1)
    const arg = node.args[0]!
    expect(arg.kind).toBe('logical-or-expr')
    if (arg.kind === 'logical-or-expr') {
      expect(arg.operands).toHaveLength(2)
    }
  })

  it('parses length(g(@.x)) with a nested FunctionExpr argument', () => {
    const node = parse('length(g(@.x))')
    expect(node.kind).toBe('function-expr')
    expect(node.name).toBe('length')
    expect(node.args).toHaveLength(1)
    const arg = node.args[0]!
    expect(arg.kind).toBe('function-expr')
    if (arg.kind === 'function-expr') {
      expect(arg.name).toBe('g')
      expect(arg.args).toHaveLength(1)
    }
  })

  it('parses length(@.x == 1) with a LogicalOrExpr argument containing a comparison', () => {
    const node = parse('length(@.x == 1)')
    expect(node.kind).toBe('function-expr')
    expect(node.name).toBe('length')
    expect(node.args).toHaveLength(1)
    const arg = node.args[0]!
    expect(arg.kind).toBe('logical-or-expr')
    if (arg.kind === 'logical-or-expr') {
      const basic = arg.operands[0]!.operands[0]!
      expect(basic.kind).toBe('comparison-expr')
    }
  })

  it('parses length(@.foo) with a bare FilterQuery argument (name segment only)', () => {
    const node = parse('length(@.foo)')
    expect(node.kind).toBe('function-expr')
    expect(node.name).toBe('length')
    expect(node.args).toHaveLength(1)
    const arg = node.args[0]!
    expect(arg.kind).toBe('filter-query')
    if (arg.kind === 'filter-query') {
      expect(arg.segments).toHaveLength(1)
      expect(arg.segments[0]!.kind).toBe('child-segment')
    }
  })
})
