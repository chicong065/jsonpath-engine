import type { ComparisonExpr, ComparisonOperator, FilterQuery, SourceSpan, TestExpr } from '@/ast/ast-nodes'
import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { parseComparable } from '@/parser/parse-comparable'
import { parseFilterQuery } from '@/parser/parse-filter-query'
import { parseFunctionExpr } from '@/parser/parse-function-expr'
import type { ParserState } from '@/parser/parser-state'
import { advance, peek, peekAt } from '@/parser/parser-state'

/**
 * Parse a `comparison-expr` per RFC 9535 ABNF. Reads a left comparable,
 * a comparison operator, and a right comparable.
 *
 * The six comparison operators are `==`, `!=`, `<`, `>`, `<=`, and `>=`.
 */
export function parseComparisonExpr(state: ParserState): ComparisonExpr {
  const left = parseComparable(state)
  const operator = parseComparisonOperator(state)
  const right = parseComparable(state)
  const span = { start: left.span.start, end: right.span.end } satisfies SourceSpan
  return { kind: 'comparison-expr', operator, left, right, span }
}

/**
 * Parse a `test-expr` per RFC 9535 ABNF. Reads an optional `!` (bang)
 * for negation, then either a `FilterQuery` (when the lookahead is `$`
 * or `@`) or a `FunctionExpr` (when the lookahead is `name` followed by
 * `lparen`).
 *
 * Well-typedness constraints (e.g. rejecting a value-type function result
 * as a logical test) are enforced separately by the well-typedness pass
 * in `well-typedness.ts`.
 */
export function parseTestExpr(state: ParserState): TestExpr {
  const first = peek(state)
  let negated = false

  if (first.kind === 'bang') {
    negated = true
    advance(state)
  }

  const token = peek(state)
  const start = negated ? first.start : token.start

  if (token.kind === 'root-identifier' || token.kind === 'current-node-identifier') {
    const filterQuery = parseFilterQuery(state)
    const span = { start, end: filterQuery.span.end } satisfies SourceSpan
    return { kind: 'test-expr', negated, test: filterQuery, span }
  }

  if (token.kind === 'name') {
    const next = peekAt(state, 1)
    if (next.kind === 'lparen') {
      const functionExpr = parseFunctionExpr(state)
      const span = { start, end: functionExpr.span.end } satisfies SourceSpan
      return { kind: 'test-expr', negated, test: functionExpr, span }
    }
  }

  throw new JsonPathSyntaxError('expected a filter-query or function-expr in test-expr', {
    query: state.query,
    start: token.start,
    end: token.end,
    code: 'unexpected-character',
  })
}

/**
 * Alias for `parseFilterQuery`. Kept for backward compatibility with
 * tests that import this name from `parse-comparison-expr`.
 *
 * @internal
 */
export function parseFilterQueryShim(state: ParserState): FilterQuery {
  return parseFilterQuery(state)
}

function parseComparisonOperator(state: ParserState): ComparisonOperator {
  const token = peek(state)
  switch (token.kind) {
    case 'eq-eq':
      advance(state)
      return '=='
    case 'bang-eq':
      advance(state)
      return '!='
    case 'lt':
      advance(state)
      return '<'
    case 'le':
      advance(state)
      return '<='
    case 'gt':
      advance(state)
      return '>'
    case 'ge':
      advance(state)
      return '>='
    default:
      throw new JsonPathSyntaxError('expected a comparison operator (==, !=, <, >, <=, >=)', {
        query: state.query,
        start: token.start,
        end: token.end,
        code: 'unexpected-character',
      })
  }
}
