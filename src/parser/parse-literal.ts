import type { Literal, LiteralFalse, LiteralNull, LiteralNumber, LiteralString, LiteralTrue } from '@/ast/ast-nodes'
import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { decodeStringLiteral } from '@/parser/decode-string-literal'
import type { ParserState } from '@/parser/parser-state'
import { advance, peek } from '@/parser/parser-state'

/**
 * Parse a `literal` per RFC 9535 ABNF. Number, string, true, false,
 * or null. The string-literal token's text is the raw quoted source,
 * and this parser decodes it to a JS string.
 */
export function parseLiteral(state: ParserState): Literal {
  const token = peek(state)
  switch (token.kind) {
    case 'number-literal': {
      advance(state)
      return {
        kind: 'literal-number',
        value: Number(token.text),
        span: { start: token.start, end: token.end },
      } satisfies LiteralNumber
    }
    case 'string-literal': {
      advance(state)
      return {
        kind: 'literal-string',
        value: decodeStringLiteral(token.text, token.start, state.query),
        span: { start: token.start, end: token.end },
      } satisfies LiteralString
    }
    case 'true': {
      advance(state)
      return {
        kind: 'literal-true',
        span: { start: token.start, end: token.end },
      } satisfies LiteralTrue
    }
    case 'false': {
      advance(state)
      return {
        kind: 'literal-false',
        span: { start: token.start, end: token.end },
      } satisfies LiteralFalse
    }
    case 'null': {
      advance(state)
      return {
        kind: 'literal-null',
        span: { start: token.start, end: token.end },
      } satisfies LiteralNull
    }
    default: {
      throw new JsonPathSyntaxError('expected a literal', {
        query: state.query,
        start: token.start,
        end: token.end,
        code: 'unexpected-character',
      })
    }
  }
}
