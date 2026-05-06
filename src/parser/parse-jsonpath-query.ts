import type { JsonpathQuery, Segment, SourceSpan } from '@/ast/ast-nodes'
import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { tokenizeQuery } from '@/lexer/tokenize-query'
import { parseSegmentOrNull } from '@/parser/parse-segments'
import { createParserState, expectKind, peek, peekRaw } from '@/parser/parser-state'
import { runWellTypedness } from '@/parser/well-typedness'

/**
 * Parse a complete JSONPath query string into an AST. Throws
 * `JsonPathSyntaxError` on any parse failure.
 */
export function parseJsonpathQuery(query: string): JsonpathQuery {
  const tokens = tokenizeQuery(query)
  const state = createParserState(query, tokens)

  // RFC 9535 does not allow leading whitespace before '$'.
  const firstRaw = peekRaw(state)
  if (firstRaw.kind === 'whitespace') {
    throw new JsonPathSyntaxError('leading whitespace is not allowed in a JSONPath query', {
      query: state.query,
      start: firstRaw.start,
      end: firstRaw.end,
      code: 'unexpected-character',
    })
  }

  const rootToken = expectKind(
    state,
    'root-identifier',
    "expected '$' at the start of a JSONPath query",
    'expected-segment'
  )

  const segments: Segment[] = []
  while (true) {
    const segment = parseSegmentOrNull(state)
    if (segment === null) {
      break
    }
    segments.push(segment)
  }

  // RFC 9535 does not allow trailing whitespace after the last segment.
  // After the loop, `state.cursor` may have been advanced past any
  // trailing whitespace by the `peek()` call inside `parseSegmentOrNull`.
  // Check the token just before the cursor to detect skipped whitespace.
  if (state.cursor > 0 && state.tokens[state.cursor - 1]!.kind === 'whitespace') {
    const whitespaceToken = state.tokens[state.cursor - 1]!
    throw new JsonPathSyntaxError('trailing whitespace is not allowed in a JSONPath query', {
      query: state.query,
      start: whitespaceToken.start,
      end: whitespaceToken.end,
      code: 'trailing-input',
    })
  }

  const trailing = peek(state)
  if (trailing.kind !== 'eof') {
    throw new JsonPathSyntaxError('unexpected trailing input after JSONPath query', {
      query: state.query,
      start: trailing.start,
      end: trailing.end,
      code: 'trailing-input',
    })
  }

  const end = segments.length > 0 ? segments[segments.length - 1]!.span.end : rootToken.end

  const span = { start: 0, end } satisfies SourceSpan
  const result = { kind: 'jsonpath-query', segments, span } satisfies JsonpathQuery
  runWellTypedness(result, query)
  return result
}
