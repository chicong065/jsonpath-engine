import type {
  BasicExpr,
  ComparisonExpr,
  ComparisonOperator,
  LogicalAndExpr,
  LogicalOrExpr,
  ParenExpr,
  SourceSpan,
  TestExpr,
} from '@/ast/ast-nodes'
import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { parseComparable } from '@/parser/parse-comparable'
import { parseTestExpr } from '@/parser/parse-comparison-expr'
import { parseFilterQuery } from '@/parser/parse-filter-query'
import { parseFunctionExpr } from '@/parser/parse-function-expr'
import type { ParserState } from '@/parser/parser-state'
import { advance, expectKind, peek, peekAt } from '@/parser/parser-state'

/**
 * Parse a `logical-or-expr` per RFC 9535 ABNF. This is the top-level
 * filter expression form: one or more `logical-and-expr` separated by
 * the `||` operator.
 *
 * Operator precedence (highest to lowest):
 * - `paren-expr`, `comparison-expr`, `test-expr` are `basic-expr`
 * - `logical-and-expr` is `basic-expr (&& basic-expr)*`
 * - `logical-or-expr` is `logical-and-expr (|| logical-and-expr)*`
 */
export function parseLogicalOrExpr(state: ParserState): LogicalOrExpr {
  const first = parseLogicalAndExpr(state)
  const start = first.span.start
  const operands = [first]

  while (peek(state).kind === 'or-or') {
    advance(state)
    operands.push(parseLogicalAndExpr(state))
  }

  const lastSpan = operands[operands.length - 1]!.span
  const span = { start, end: lastSpan.end } satisfies SourceSpan
  return { kind: 'logical-or-expr', operands, span }
}

function parseLogicalAndExpr(state: ParserState): LogicalAndExpr {
  const first = parseBasicExpr(state)
  const start = first.span.start
  const operands = [first]

  while (peek(state).kind === 'and-and') {
    advance(state)
    operands.push(parseBasicExpr(state))
  }

  const lastSpan = operands[operands.length - 1]!.span
  const span = { start, end: lastSpan.end } satisfies SourceSpan
  return { kind: 'logical-and-expr', operands, span }
}

/**
 * Parse one `basic-expr`. Dispatches on the leading non-whitespace token
 * to one of: paren-expr, comparison-expr, or test-expr.
 *
 * Disambiguation for `$`/`@` and function-expr:
 *
 * 1. If the token is `lparen`, parse a non-negated paren-expr.
 * 2. If the token is `bang`:
 *    a. If the next token is `lparen`, parse a negated paren-expr.
 *    b. Otherwise delegate to `parseTestExpr` which handles the `!` itself.
 * 3. If the token is a literal start (`number-literal`, `string-literal`,
 *    `true`, `false`, `null`), parse a comparable and require a comparison
 *    operator (a bare literal is a syntax error as a standalone test).
 * 4. If the token is `$` or `@`, snapshot the cursor, parse a
 *    `FilterQuery` shim, then peek for a comparison operator. If one is
 *    found, restore the cursor and parse a full `ComparisonExpr` (using
 *    `parseSingularQuery` internally via `parseComparable`). If not,
 *    use the already-parsed `FilterQuery` as a `TestExpr`.
 * 5. If the token is `name` followed by `lparen`, parse a `FunctionExpr`,
 *    then peek for a comparison operator. If one is found, complete a
 *    `ComparisonExpr`. If not, wrap the function-expr as a `TestExpr`.
 */
function parseBasicExpr(state: ParserState): BasicExpr {
  const token = peek(state)

  if (token.kind === 'lparen') {
    return parseParenExpr(state, false, token.start)
  }

  if (token.kind === 'bang') {
    const next = peekAt(state, 1)
    if (next.kind === 'lparen') {
      const bangStart = token.start
      advance(state)
      return parseParenExpr(state, true, bangStart)
    }
    return parseTestExpr(state)
  }

  if (
    token.kind === 'number-literal' ||
    token.kind === 'string-literal' ||
    token.kind === 'true' ||
    token.kind === 'false' ||
    token.kind === 'null'
  ) {
    const left = parseComparable(state)
    const operator = parseComparisonOperatorOrThrow(state, left.span.start)
    const right = parseComparable(state)
    const span = { start: left.span.start, end: right.span.end } satisfies SourceSpan
    return { kind: 'comparison-expr', operator, left, right, span } satisfies ComparisonExpr
  }

  if (token.kind === 'root-identifier' || token.kind === 'current-node-identifier') {
    const savedCursor = state.cursor
    const filterQuery = parseFilterQuery(state)
    const nextToken = peek(state)
    if (isComparisonOp(nextToken.kind)) {
      state.cursor = savedCursor
      const left = parseComparable(state)
      const operator = parseComparisonOperatorOrThrow(state, left.span.start)
      const right = parseComparable(state)
      const span = { start: left.span.start, end: right.span.end } satisfies SourceSpan
      return { kind: 'comparison-expr', operator, left, right, span } satisfies ComparisonExpr
    }
    const span = { start: token.start, end: filterQuery.span.end } satisfies SourceSpan
    return { kind: 'test-expr', negated: false, test: filterQuery, span } satisfies TestExpr
  }

  if (token.kind === 'name') {
    const next = peekAt(state, 1)
    if (next.kind === 'lparen') {
      const functionExpr = parseFunctionExpr(state)
      const nextToken = peek(state)
      if (isComparisonOp(nextToken.kind)) {
        const operator = parseComparisonOperatorOrThrow(state, functionExpr.span.start)
        const right = parseComparable(state)
        const span = { start: functionExpr.span.start, end: right.span.end } satisfies SourceSpan
        return {
          kind: 'comparison-expr',
          operator,
          left: functionExpr,
          right,
          span,
        } satisfies ComparisonExpr
      }
      const span = {
        start: functionExpr.span.start,
        end: functionExpr.span.end,
      } satisfies SourceSpan
      return { kind: 'test-expr', negated: false, test: functionExpr, span } satisfies TestExpr
    }
  }

  throw new JsonPathSyntaxError('expected a filter expression (comparison, test, or paren-expr)', {
    query: state.query,
    start: token.start,
    end: token.end,
    code: 'unexpected-character',
  })
}

function parseParenExpr(state: ParserState, negated: boolean, start: number): ParenExpr {
  expectKind(state, 'lparen', "expected '('")
  const inner = parseLogicalOrExpr(state)
  const closeParen = expectKind(state, 'rparen', "expected ')' to close paren-expr", 'expected-paren-close')
  const span = { start, end: closeParen.end } satisfies SourceSpan
  return { kind: 'paren-expr', negated, inner, span }
}

function isComparisonOp(kind: string): kind is ComparisonOperator {
  return kind === 'eq-eq' || kind === 'bang-eq' || kind === 'lt' || kind === 'le' || kind === 'gt' || kind === 'ge'
}

function tokenKindToOp(kind: string): ComparisonOperator {
  switch (kind) {
    case 'eq-eq':
      return '=='
    case 'bang-eq':
      return '!='
    case 'lt':
      return '<'
    case 'le':
      return '<='
    case 'gt':
      return '>'
    case 'ge':
      return '>='
    default:
      throw new Error(`unexpected comparison op token kind: ${kind}`)
  }
}

function parseComparisonOperatorOrThrow(state: ParserState, exprStart: number): ComparisonOperator {
  const token = peek(state)
  if (!isComparisonOp(token.kind)) {
    throw new JsonPathSyntaxError(
      'expected a comparison operator (==, !=, <, >, <=, >=) or a filter-query/function as a test; a bare literal is not a valid logical test',
      {
        query: state.query,
        start: exprStart,
        end: token.end,
        code: 'unexpected-character',
      }
    )
  }
  advance(state)
  return tokenKindToOp(token.kind)
}
