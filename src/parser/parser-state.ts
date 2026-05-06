import { JsonPathSyntaxError, type JsonPathSyntaxErrorCode } from '@/errors/jsonpath-errors'
import type { Token, TokenKind } from '@/lexer/token-types'

/**
 * Mutable cursor over a token stream produced by `tokenizeQuery`.
 * Carries the original query string so that errors can quote the
 * source.
 */
export type ParserState = {
  readonly query: string
  readonly tokens: readonly Token[]
  cursor: number
}

/**
 * Build a fresh parser state pointing at the start of the token list.
 */
export function createParserState(query: string, tokens: readonly Token[]): ParserState {
  return { query, tokens, cursor: 0 }
}

/**
 * Return the current non-whitespace token without consuming it. Skips
 * any leading whitespace tokens at the cursor as a side effect.
 */
export function peek(state: ParserState): Token {
  while (state.cursor < state.tokens.length && state.tokens[state.cursor]!.kind === 'whitespace') {
    state.cursor += 1
  }
  return state.tokens[state.cursor]!
}

/**
 * Return the token at the current cursor position without consuming it
 * and without skipping any whitespace. Used to detect forbidden
 * whitespace in positions where the RFC 9535 ABNF requires immediate
 * adjacency (e.g. between a dot and a member name, or between a
 * function name and its opening parenthesis).
 */
export function peekRaw(state: ParserState): Token {
  return state.tokens[state.cursor]!
}

/**
 * Look ahead to the nth non-whitespace token from the current cursor.
 * `peekAt(state, 0)` is equivalent to `peek(state)`. Does not advance the
 * cursor.
 */
export function peekAt(state: ParserState, offset: number): Token {
  let cursorIndex = state.cursor
  let nonWhitespaceVisited = 0
  while (cursorIndex < state.tokens.length) {
    const token = state.tokens[cursorIndex]!
    if (token.kind === 'whitespace') {
      cursorIndex += 1
      continue
    }
    if (nonWhitespaceVisited === offset) {
      return token
    }
    nonWhitespaceVisited += 1
    cursorIndex += 1
  }
  return state.tokens[state.tokens.length - 1]!
}

/**
 * Consume the current non-whitespace token and return it.
 */
export function advance(state: ParserState): Token {
  const token = peek(state)
  state.cursor += 1
  return token
}

/**
 * Skip any whitespace at the cursor without consuming a non-whitespace
 * token.
 */
export function skipWhitespace(state: ParserState): void {
  while (state.cursor < state.tokens.length && state.tokens[state.cursor]!.kind === 'whitespace') {
    state.cursor += 1
  }
}

/**
 * Consume the current non-whitespace token if its kind matches,
 * otherwise throw `JsonPathSyntaxError`.
 */
export function expectKind(
  state: ParserState,
  kind: TokenKind,
  message: string,
  code: JsonPathSyntaxErrorCode = 'unexpected-character'
): Token {
  const token = peek(state)
  if (token.kind !== kind) {
    throw new JsonPathSyntaxError(message, {
      query: state.query,
      start: token.start,
      end: token.end,
      code,
    })
  }
  return advance(state)
}
