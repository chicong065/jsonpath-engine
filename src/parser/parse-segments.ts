import type {
  ChildSegment,
  DescendantSegment,
  NameSelector,
  Segment,
  Selector,
  SourceSpan,
  WildcardSelector,
} from '@/ast/ast-nodes'
import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { parseSelector } from '@/parser/parse-selectors'
import type { ParserState } from '@/parser/parser-state'
import { advance, expectKind, peek, peekRaw } from '@/parser/parser-state'

/**
 * Try to parse one segment at the cursor. Returns `null` if the
 * lookahead does not begin a segment. The top-level parser uses the
 * `null` return as a signal that the segments list is complete.
 *
 * Per RFC 9535 ABNF, whitespace is NOT allowed between a dot (or `..`)
 * and the member-name or wildcard that follows it. Any intervening
 * whitespace token is therefore treated as a syntax error.
 */
export function parseSegmentOrNull(state: ParserState): Segment | null {
  const token = peek(state)

  if (token.kind === 'dot') {
    // Consume the dot first, then inspect the raw next token so that
    // any whitespace between the dot and the following name/wildcard is
    // detected and rejected.
    const dotToken = advance(state)
    const rawAfterDot = peekRaw(state)

    if (rawAfterDot.kind === 'whitespace') {
      throw new JsonPathSyntaxError("whitespace between '.' and member name is not allowed", {
        query: state.query,
        start: rawAfterDot.start,
        end: rawAfterDot.end,
        code: 'unexpected-character',
      })
    }

    // `name`, `true`, `false`, and `null` tokens are all valid as
    // member-name shorthand after a dot. The RFC 9535 ABNF allows any
    // name-first / name-char identifier here. `true`, `false`, and `null`
    // are lexed as keywords but are valid member names.
    if (
      rawAfterDot.kind === 'name' ||
      rawAfterDot.kind === 'true' ||
      rawAfterDot.kind === 'false' ||
      rawAfterDot.kind === 'null'
    ) {
      const nameToken = advance(state)
      const selector = {
        kind: 'name-selector',
        name: nameToken.text,
        span: { start: nameToken.start, end: nameToken.end },
      } satisfies NameSelector
      const span = { start: dotToken.start, end: nameToken.end } satisfies SourceSpan
      const childSegment = {
        kind: 'child-segment',
        selectors: [selector],
        span,
      } satisfies ChildSegment
      return childSegment
    }

    if (rawAfterDot.kind === 'star') {
      const starToken = advance(state)
      const selector = {
        kind: 'wildcard-selector',
        span: { start: starToken.start, end: starToken.end },
      } satisfies WildcardSelector
      const span = { start: dotToken.start, end: starToken.end } satisfies SourceSpan
      const childSegment = {
        kind: 'child-segment',
        selectors: [selector],
        span,
      } satisfies ChildSegment
      return childSegment
    }

    // Put the cursor back before the dot so the caller sees no progress
    // and returns null (or handles trailing input).
    state.cursor -= 1
    return null
  }

  if (token.kind === 'dot-dot') {
    const dotDotToken = advance(state)

    // Whitespace is not allowed between `..` and the following token.
    const rawAfterDotDot = peekRaw(state)

    if (rawAfterDotDot.kind === 'whitespace') {
      throw new JsonPathSyntaxError("whitespace after '..' is not allowed", {
        query: state.query,
        start: rawAfterDotDot.start,
        end: rawAfterDotDot.end,
        code: 'unexpected-character',
      })
    }

    // A bald `$..` with no selector following it is a syntax error.
    if (
      rawAfterDotDot.kind === 'eof' ||
      rawAfterDotDot.kind === 'rbracket' ||
      rawAfterDotDot.kind === 'comma' ||
      rawAfterDotDot.kind === 'rparen'
    ) {
      throw new JsonPathSyntaxError("descendant segment '..' must be followed by a selector", {
        query: state.query,
        start: dotDotToken.start,
        end: dotDotToken.end,
        code: 'expected-selector',
      })
    }

    const after = peek(state)

    if (after.kind === 'lbracket') {
      const selectors = parseBracketedSelection(state)
      const closeBracketEnd = state.tokens[state.cursor - 1]!.end
      const span = { start: dotDotToken.start, end: closeBracketEnd } satisfies SourceSpan
      const descendantSegment = {
        kind: 'descendant-segment',
        selectors,
        span,
      } satisfies DescendantSegment
      return descendantSegment
    }

    // `name`, `true`, `false`, and `null` tokens are all valid as
    // member-name shorthand after `..`. The RFC 9535 ABNF allows any
    // name-first / name-char identifier here. `true`, `false`, `null`
    // are lexed as keywords but are valid member names.
    if (after.kind === 'name' || after.kind === 'true' || after.kind === 'false' || after.kind === 'null') {
      const nameToken = advance(state)
      const selector = {
        kind: 'name-selector',
        name: nameToken.text,
        span: { start: nameToken.start, end: nameToken.end },
      } satisfies NameSelector
      const span = { start: dotDotToken.start, end: nameToken.end } satisfies SourceSpan
      const descendantSegment = {
        kind: 'descendant-segment',
        selectors: [selector],
        span,
      } satisfies DescendantSegment
      return descendantSegment
    }

    if (after.kind === 'star') {
      const starToken = advance(state)
      const selector = {
        kind: 'wildcard-selector',
        span: { start: starToken.start, end: starToken.end },
      } satisfies WildcardSelector
      const span = { start: dotDotToken.start, end: starToken.end } satisfies SourceSpan
      const descendantSegment = {
        kind: 'descendant-segment',
        selectors: [selector],
        span,
      } satisfies DescendantSegment
      return descendantSegment
    }

    throw new JsonPathSyntaxError("descendant segment '..' must be followed by a selector", {
      query: state.query,
      start: dotDotToken.start,
      end: dotDotToken.end,
      code: 'expected-selector',
    })
  }

  if (token.kind === 'lbracket') {
    const openBracketStart = token.start
    const selectors = parseBracketedSelection(state)
    const closeBracketEnd = state.tokens[state.cursor - 1]!.end
    const span = { start: openBracketStart, end: closeBracketEnd } satisfies SourceSpan
    const childSegment = { kind: 'child-segment', selectors, span } satisfies ChildSegment
    return childSegment
  }

  return null
}

function parseBracketedSelection(state: ParserState): Selector[] {
  const openBracket = expectKind(state, 'lbracket', "expected '['")

  const first = peek(state)
  if (first.kind === 'rbracket') {
    throw new JsonPathSyntaxError('bracketed selection must not be empty', {
      query: state.query,
      start: openBracket.start,
      end: first.end,
      code: 'empty-bracketed-selection',
    })
  }

  const selectors = [parseSelector(state)]

  while (true) {
    const next = peek(state)
    if (next.kind === 'comma') {
      advance(state)
      const afterComma = peek(state)
      if (afterComma.kind === 'rbracket') {
        throw new JsonPathSyntaxError('trailing comma in bracketed selection', {
          query: state.query,
          start: next.start,
          end: afterComma.end,
          code: 'expected-selector',
        })
      }
      selectors.push(parseSelector(state))
      continue
    }
    break
  }

  expectKind(state, 'rbracket', "expected ']' to close bracketed selection", 'expected-comma-or-bracket')
  return selectors
}
