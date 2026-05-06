import { describe, expect, it } from 'vitest'

import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { tokenizeQuery } from '@/lexer/tokenize-query'
import { parseComparisonExpr, parseFilterQueryShim, parseTestExpr } from '@/parser/parse-comparison-expr'
import { createParserState } from '@/parser/parser-state'

const parseComparison = (input: string) => {
  const state = createParserState(input, tokenizeQuery(input))
  return parseComparisonExpr(state)
}

const parseTest = (input: string) => {
  const state = createParserState(input, tokenizeQuery(input))
  return parseTestExpr(state)
}

const parseFilterQuery = (input: string) => {
  const state = createParserState(input, tokenizeQuery(input))
  return parseFilterQueryShim(state)
}

describe('parseComparisonExpr', () => {
  it('parses @.age == 10 with operator ==', () => {
    const node = parseComparison('@.age == 10')
    expect(node.kind).toBe('comparison-expr')
    expect(node.operator).toBe('==')
    expect(node.left.kind).toBe('singular-query')
    expect(node.right.kind).toBe('literal-number')
  })

  it('parses a function-expr on the left with length(@.x) > 0', () => {
    const node = parseComparison('length(@) > 0')
    expect(node.kind).toBe('comparison-expr')
    expect(node.operator).toBe('>')
    expect(node.left.kind).toBe('function-expr')
    expect(node.right.kind).toBe('literal-number')
  })

  it('parses $.a != $.b with two singular-queries', () => {
    const node = parseComparison('$.a != $.b')
    expect(node.kind).toBe('comparison-expr')
    expect(node.operator).toBe('!=')
    expect(node.left.kind).toBe('singular-query')
    expect(node.right.kind).toBe('singular-query')
  })

  it('parses null == @.x with literal-null on the left', () => {
    const node = parseComparison('null == @.x')
    expect(node.kind).toBe('comparison-expr')
    expect(node.left.kind).toBe('literal-null')
    expect(node.operator).toBe('==')
    expect(node.right.kind).toBe('singular-query')
  })

  it('handles all six operators', () => {
    const ops = ['==', '!=', '<', '>', '<=', '>='] as const
    for (const operator of ops) {
      const node = parseComparison(`@.a ${operator} @.b`)
      expect(node.operator).toBe(operator)
    }
  })

  it('throws when no comparison operator follows the left comparable', () => {
    expect(() => parseComparison('@.a')).toThrow(JsonPathSyntaxError)
  })
})

describe('parseTestExpr', () => {
  it('parses @.foo as a test-expr containing a filter-query', () => {
    const node = parseTest('@.foo')
    expect(node.kind).toBe('test-expr')
    expect(node.negated).toBe(false)
    expect(node.test.kind).toBe('filter-query')
    if (node.test.kind === 'filter-query') {
      expect(node.test.base).toBe('current')
    }
  })

  it('parses !@.foo with negated: true', () => {
    const node = parseTest('!@.foo')
    expect(node.kind).toBe('test-expr')
    expect(node.negated).toBe(true)
    expect(node.test.kind).toBe('filter-query')
  })

  it('parses match(@.s, "x") as a test-expr with a function-expr', () => {
    const node = parseTest('match(@, "x")')
    expect(node.kind).toBe('test-expr')
    expect(node.negated).toBe(false)
    expect(node.test.kind).toBe('function-expr')
    if (node.test.kind === 'function-expr') {
      expect(node.test.name).toBe('match')
    }
  })

  it('parses !length("a") as negated function-expr test', () => {
    const node = parseTest('!length("a")')
    expect(node.kind).toBe('test-expr')
    expect(node.negated).toBe(true)
    expect(node.test.kind).toBe('function-expr')
  })
})

describe('parseFilterQueryShim', () => {
  it('parses @ alone as a current-node filter-query', () => {
    const node = parseFilterQuery('@')
    expect(node.kind).toBe('filter-query')
    expect(node.base).toBe('current')
    expect(node.segments).toHaveLength(0)
  })

  it('parses $ alone as a root filter-query', () => {
    const node = parseFilterQuery('$')
    expect(node.kind).toBe('filter-query')
    expect(node.base).toBe('root')
    expect(node.segments).toHaveLength(0)
  })

  it('parses @.foo as a filter-query with one name segment', () => {
    const node = parseFilterQuery('@.foo')
    expect(node.kind).toBe('filter-query')
    expect(node.base).toBe('current')
    expect(node.segments).toHaveLength(1)
  })

  it('parses $.foo.bar as a filter-query with two segments', () => {
    const node = parseFilterQuery('$.foo.bar')
    expect(node.kind).toBe('filter-query')
    expect(node.base).toBe('root')
    expect(node.segments).toHaveLength(2)
  })

  it('parses $..* as a filter-query with a descendant-wildcard segment', () => {
    const node = parseFilterQuery('$..*')
    expect(node.kind).toBe('filter-query')
    expect(node.base).toBe('root')
    expect(node.segments).toHaveLength(1)
    expect(node.segments[0]!.kind).toBe('descendant-segment')
  })

  it('parses @..items as a test-expr with a filter-query containing a descendant segment', () => {
    const node = parseTest('@..items')
    expect(node.kind).toBe('test-expr')
    expect(node.test.kind).toBe('filter-query')
    if (node.test.kind === 'filter-query') {
      expect(node.test.segments).toHaveLength(1)
      expect(node.test.segments[0]!.kind).toBe('descendant-segment')
    }
  })
})
