import type { FunctionArgument, FunctionExpr } from '@/ast/ast-nodes'
import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { parseFilterQuery } from '@/parser/parse-filter-query'
import { parseLiteral } from '@/parser/parse-literal'
import { parseLogicalOrExpr } from '@/parser/parse-logical-expr'
import type { ParserState } from '@/parser/parser-state'
import { advance, expectKind, peek, peekAt, peekRaw } from '@/parser/parser-state'

// Note: parse-logical-expr.ts imports parseFunctionExpr, and this file
// imports parseLogicalOrExpr from parse-logical-expr.ts. This is a valid
// ESM circular dependency. ES modules handle this through live bindings:
// by the time parseFunctionArgument is actually called at runtime, both
// modules are fully initialized and parseLogicalOrExpr is available.

/**
 * Parse a `function-expr` per RFC 9535 ABNF. Reads the function name,
 * the opening parenthesis, zero or more comma-separated arguments, and
 * the closing parenthesis.
 *
 * Each argument may be a `Literal`, `FilterQuery`, `LogicalOrExpr`, or
 * nested `FunctionExpr`. A snapshot/restore strategy disambiguates bare
 * filter-query arguments from larger expressions that start with the
 * same `$`/`@` prefix.
 *
 * @internal
 */
export function parseFunctionExpr(state: ParserState): FunctionExpr {
  const nameToken = expectKind(state, 'name', 'expected function name')
  const start = nameToken.start
  const name = nameToken.text

  // RFC 9535 ABNF: function-name "(" must be immediately adjacent.
  // No whitespace is allowed between the function name and the '('.
  const rawAfterName = peekRaw(state)
  if (rawAfterName.kind === 'whitespace') {
    throw new JsonPathSyntaxError("whitespace between function name and '(' is not allowed", {
      query: state.query,
      start: rawAfterName.start,
      end: rawAfterName.end,
      code: 'unexpected-character',
    })
  }

  expectKind(state, 'lparen', "expected '(' after function name")

  const args: FunctionArgument[] = []

  const first = peek(state)
  if (first.kind === 'rparen') {
    const closeParen = advance(state)
    return { kind: 'function-expr', name, args, span: { start, end: closeParen.end } }
  }

  args.push(parseFunctionArgument(state))

  while (true) {
    const token = peek(state)
    if (token.kind === 'rparen') {
      break
    }
    if (token.kind === 'comma') {
      advance(state)
      const next = peek(state)
      if (next.kind === 'rparen') {
        throw new JsonPathSyntaxError('trailing comma in function argument list', {
          query: state.query,
          start: token.start,
          end: next.end,
          code: 'unexpected-character',
        })
      }
      args.push(parseFunctionArgument(state))
      continue
    }
    throw new JsonPathSyntaxError("expected ',' or ')' in function argument list", {
      query: state.query,
      start: token.start,
      end: token.end,
      code: 'unexpected-character',
    })
  }

  const closeParen = expectKind(state, 'rparen', "expected ')' to close function argument list")
  return { kind: 'function-expr', name, args, span: { start, end: closeParen.end } }
}

/**
 * Parse one function argument using a snapshot/restore strategy to
 * distinguish bare filter-query and function-expr arguments from larger
 * expressions that start with the same prefix.
 *
 * Priority:
 * 1. Literal start tokens: parse literal, then check for a following
 *    comparison operator. If yes, restart as logical-or-expr.
 * 2. `name` `lparen`: parse a nested function-expr, then check for a
 *    comparison operator. If yes, restart as logical-or-expr.
 * 3. `$` or `@`: parse a filter-query, then check for any logical or
 *    comparison operator. If yes, restart as logical-or-expr.
 * 4. Anything else: delegate to logical-or-expr.
 */
function parseFunctionArgument(state: ParserState): FunctionArgument {
  const token = peek(state)

  if (
    token.kind === 'number-literal' ||
    token.kind === 'string-literal' ||
    token.kind === 'true' ||
    token.kind === 'false' ||
    token.kind === 'null'
  ) {
    const savedCursor = state.cursor
    parseLiteral(state)
    if (isOperatorNext(state)) {
      state.cursor = savedCursor
      return parseLogicalOrExpr(state)
    }
    state.cursor = savedCursor
    return parseLiteral(state)
  }

  if (token.kind === 'name' && peekAt(state, 1).kind === 'lparen') {
    const savedCursor = state.cursor
    parseFunctionExpr(state)
    if (isOperatorNext(state)) {
      state.cursor = savedCursor
      return parseLogicalOrExpr(state)
    }
    state.cursor = savedCursor
    return parseFunctionExpr(state)
  }

  if (token.kind === 'root-identifier' || token.kind === 'current-node-identifier') {
    const savedCursor = state.cursor
    parseFilterQuery(state)
    if (isOperatorNext(state)) {
      state.cursor = savedCursor
      return parseLogicalOrExpr(state)
    }
    state.cursor = savedCursor
    return parseFilterQuery(state)
  }

  return parseLogicalOrExpr(state)
}

/**
 * Returns true when the current (non-whitespace) token is a comparison
 * operator or a logical-and/or operator, indicating that the preceding
 * expression is part of a larger logical-or-expr.
 */
function isOperatorNext(state: ParserState): boolean {
  const token = peek(state)
  return (
    token.kind === 'eq-eq' ||
    token.kind === 'bang-eq' ||
    token.kind === 'lt' ||
    token.kind === 'le' ||
    token.kind === 'gt' ||
    token.kind === 'ge' ||
    token.kind === 'and-and' ||
    token.kind === 'or-or'
  )
}
