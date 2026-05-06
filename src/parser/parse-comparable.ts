import type { Comparable } from '@/ast/ast-nodes'
import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { parseFunctionExpr } from '@/parser/parse-function-expr'
import { parseLiteral } from '@/parser/parse-literal'
import { parseSingularQuery } from '@/parser/parse-singular-query'
import type { ParserState } from '@/parser/parser-state'
import { peek, peekAt } from '@/parser/parser-state'

/**
 * Parse a `comparable` per RFC 9535 ABNF. Dispatches on the leading
 * non-whitespace token to one of the three comparable forms:
 *
 * - Literal (`number-literal`, `string-literal`, `true`, `false`, `null`).
 * - SingularQuery (`$` or `@` followed by name/index segments).
 * - FunctionExpr (`name` followed immediately by `(`).
 *
 * Anything else is a `JsonPathSyntaxError`.
 */
export function parseComparable(state: ParserState): Comparable {
  const token = peek(state)

  if (
    token.kind === 'number-literal' ||
    token.kind === 'string-literal' ||
    token.kind === 'true' ||
    token.kind === 'false' ||
    token.kind === 'null'
  ) {
    return parseLiteral(state)
  }

  if (token.kind === 'root-identifier' || token.kind === 'current-node-identifier') {
    return parseSingularQuery(state)
  }

  if (token.kind === 'name') {
    const next = peekAt(state, 1)
    if (next.kind === 'lparen') {
      return parseFunctionExpr(state)
    }
  }

  throw new JsonPathSyntaxError('expected a comparable (literal, singular-query, or function-expr)', {
    query: state.query,
    start: token.start,
    end: token.end,
    code: 'unexpected-character',
  })
}
