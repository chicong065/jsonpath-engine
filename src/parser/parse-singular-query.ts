import type {
  SingularIndexSegment,
  SingularNameSegment,
  SingularQuery,
  SingularQuerySegment,
  SourceSpan,
} from '@/ast/ast-nodes'
import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { decodeStringLiteral } from '@/parser/decode-string-literal'
import type { ParserState } from '@/parser/parser-state'
import { advance, expectKind, peek, peekAt, skipWhitespace } from '@/parser/parser-state'

/**
 * Parse a `singular-query` per RFC 9535 ABNF. Starts with `$` or `@`,
 * then zero or more name segments and index segments. Slice, wildcard,
 * and filter selectors are rejected as a syntax error so the spec's
 * compile-time singular constraint is enforced at parse time.
 */
export function parseSingularQuery(state: ParserState): SingularQuery {
  const head = peek(state)
  let base: 'root' | 'current'
  if (head.kind === 'root-identifier') {
    base = 'root'
    advance(state)
  } else if (head.kind === 'current-node-identifier') {
    base = 'current'
    advance(state)
  } else {
    throw new JsonPathSyntaxError("expected '$' or '@'", {
      query: state.query,
      start: head.start,
      end: head.end,
      code: 'expected-segment',
    })
  }
  const start = head.start

  const segments: SingularQuerySegment[] = []
  while (true) {
    const token = peek(state)
    if (token.kind === 'dot') {
      // The RFC 9535 ABNF allows any name-first / name-char identifier as
      // a member-name shorthand after a dot. The keywords true, false,
      // and null are lexed as their own token kinds but remain valid
      // member names in this position.
      const next = peekAt(state, 1)
      if (next.kind === 'name' || next.kind === 'true' || next.kind === 'false' || next.kind === 'null') {
        const segmentStart = token.start
        advance(state)
        const nameToken = advance(state)
        const singularNameSegment = {
          kind: 'singular-name-segment',
          name: nameToken.text,
          span: { start: segmentStart, end: nameToken.end },
        } satisfies SingularNameSegment
        segments.push(singularNameSegment)
        continue
      }
      throw new JsonPathSyntaxError("expected member name after '.' (singular query forbids '.*')", {
        query: state.query,
        start: token.start,
        end: token.end,
        code: 'expected-selector',
      })
    }
    if (token.kind === 'lbracket') {
      const singularSegment = parseSingularBracketed(state)
      segments.push(singularSegment)
      continue
    }
    if (token.kind === 'dot-dot') {
      throw new JsonPathSyntaxError("descendant segment '..' is not allowed in a singular query", {
        query: state.query,
        start: token.start,
        end: token.end,
        code: 'expected-selector',
      })
    }
    break
  }

  const lastSpan = segments.length === 0 ? { start: head.start, end: head.end } : segments[segments.length - 1]!.span
  const span = { start, end: lastSpan.end } satisfies SourceSpan
  return { kind: 'singular-query', base, segments, span }
}

function parseSingularBracketed(state: ParserState): SingularQuerySegment {
  const openBracket = expectKind(state, 'lbracket', "expected '['")
  skipWhitespace(state)
  const token = peek(state)
  if (token.kind === 'string-literal') {
    advance(state)
    skipWhitespace(state)
    const closeBracket = expectKind(state, 'rbracket', "expected ']'")
    return {
      kind: 'singular-name-segment',
      name: decodeStringLiteral(token.text, token.start, state.query),
      span: { start: openBracket.start, end: closeBracket.end },
    } satisfies SingularNameSegment
  }
  if (token.kind === 'number-literal') {
    advance(state)
    skipWhitespace(state)
    const after = peek(state)
    if (after.kind === 'colon') {
      throw new JsonPathSyntaxError('slice selector is not allowed in a singular query', {
        query: state.query,
        start: token.start,
        end: after.end,
        code: 'expected-selector',
      })
    }
    const closeBracket = expectKind(state, 'rbracket', "expected ']'")
    return {
      kind: 'singular-index-segment',
      index: Number.parseInt(token.text, 10),
      span: { start: openBracket.start, end: closeBracket.end },
    } satisfies SingularIndexSegment
  }
  if (token.kind === 'star') {
    throw new JsonPathSyntaxError('wildcard is not allowed in a singular query', {
      query: state.query,
      start: token.start,
      end: token.end,
      code: 'expected-selector',
    })
  }
  throw new JsonPathSyntaxError("expected a name or index inside '[ ... ]' of a singular query", {
    query: state.query,
    start: token.start,
    end: token.end,
    code: 'expected-selector',
  })
}
