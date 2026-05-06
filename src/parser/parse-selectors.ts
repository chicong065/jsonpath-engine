import type {
  FilterSelector,
  IndexSelector,
  NameSelector,
  Selector,
  SliceSelector,
  SourceSpan,
  WildcardSelector,
} from '@/ast/ast-nodes'
import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { decodeStringLiteral } from '@/parser/decode-string-literal'
import { parseLogicalOrExpr } from '@/parser/parse-logical-expr'
import type { ParserState } from '@/parser/parser-state'
import { advance, peek, peekAt } from '@/parser/parser-state'

// RFC 9535 restricts int values in index and slice selectors to the
// range [-(2^53 - 1), 2^53 - 1] (i.e., Number.MIN_SAFE_INTEGER to
// Number.MAX_SAFE_INTEGER). This constant is 2^53.
const SAFE_INTEGER_BOUND = 9007199254740992

/**
 * Parse a single selector inside a bracketed selection. Does NOT
 * consume surrounding brackets or commas. The bracketed-selection
 * loop in `parse-segments.ts` handles those.
 */
export function parseSelector(state: ParserState): Selector {
  const token = peek(state)

  if (token.kind === 'string-literal') {
    advance(state)
    const name = decodeStringLiteral(token.text, token.start, state.query)
    return {
      kind: 'name-selector',
      name,
      span: { start: token.start, end: token.end },
    } satisfies NameSelector
  }

  if (token.kind === 'star') {
    advance(state)
    return {
      kind: 'wildcard-selector',
      span: { start: token.start, end: token.end },
    } satisfies WildcardSelector
  }

  if (token.kind === 'question') {
    const questionStart = token.start
    advance(state)
    const expr = parseLogicalOrExpr(state)
    const span = { start: questionStart, end: expr.span.end } satisfies SourceSpan
    return {
      kind: 'filter-selector',
      expr,
      span,
    } satisfies FilterSelector
  }

  if (token.kind === 'colon') {
    return parseSliceSelector(state, null, token.start)
  }

  if (token.kind === 'number-literal') {
    const next = peekAt(state, 1)
    if (next.kind === 'colon') {
      const numberToken = advance(state)
      const sliceStart = parseIntegerToken(numberToken.text, numberToken.start, numberToken.end, state.query)
      return parseSliceSelector(state, sliceStart, numberToken.start)
    }
    advance(state)
    const index = parseIntegerToken(token.text, token.start, token.end, state.query)
    return {
      kind: 'index-selector',
      index,
      span: { start: token.start, end: token.end },
    } satisfies IndexSelector
  }

  throw new JsonPathSyntaxError('expected a selector (name, index, wildcard, slice, or filter)', {
    query: state.query,
    start: token.start,
    end: token.end,
    code: 'expected-selector',
  })
}

function parseSliceSelector(state: ParserState, start: number | null, spanStart: number): SliceSelector {
  const colonToken = advance(state)
  let spanEnd = colonToken.end

  let end: number | null = null
  const afterColon = peek(state)
  if (afterColon.kind === 'number-literal') {
    const numberToken = advance(state)
    end = parseIntegerToken(numberToken.text, numberToken.start, numberToken.end, state.query)
    spanEnd = numberToken.end
  }

  let step: number | null = null
  const maybeSecondColon = peek(state)
  if (maybeSecondColon.kind === 'colon') {
    advance(state)
    spanEnd = maybeSecondColon.end
    const afterSecondColon = peek(state)
    if (afterSecondColon.kind === 'number-literal') {
      const numberToken = advance(state)
      step = parseIntegerToken(numberToken.text, numberToken.start, numberToken.end, state.query)
      spanEnd = numberToken.end
    }
  }

  const span = { start: spanStart, end: spanEnd } satisfies SourceSpan
  return { kind: 'slice-selector', start, end, step, span }
}

/**
 * Parse a number-literal token text as an RFC 9535 integer value.
 * Rejects:
 * - Decimal notation (text contains `.`)
 * - The value `-0`
 * - Values outside the safe-integer range [-(2^53-1), 2^53-1]
 */
function parseIntegerToken(text: string, start: number, end: number, query: string): number {
  // Reject decimal numbers in index / slice positions.
  if (text.includes('.')) {
    throw new JsonPathSyntaxError('decimal numbers are not allowed in index or slice selectors', {
      query,
      start,
      end,
      code: 'fractional-int',
    })
  }

  // Reject -0 explicitly: the spec defines int as 0 or sign + digit1-9 + digits.
  if (text === '-0') {
    throw new JsonPathSyntaxError("'-0' is not a valid integer in index or slice selectors", {
      query,
      start,
      end,
      code: 'invalid-number',
    })
  }

  // Parse the raw text as an integer. For very large values, parseInt returns
  // Infinity or a rounded value, so out-of-range values must be detected
  // separately. The spec allows values in [-(2^53 - 1), 2^53 - 1].
  //
  // Use BigInt for accurate large-number comparison.
  let parsedInteger: bigint
  try {
    parsedInteger = BigInt(text)
  } catch {
    throw new JsonPathSyntaxError('integer out of range in index or slice selector', {
      query,
      start,
      end,
      code: 'invalid-number',
    })
  }

  if (parsedInteger <= -BigInt(SAFE_INTEGER_BOUND) || parsedInteger >= BigInt(SAFE_INTEGER_BOUND)) {
    throw new JsonPathSyntaxError('integer out of safe range in index or slice selector', {
      query,
      start,
      end,
      code: 'invalid-number',
    })
  }

  return Number(parsedInteger)
}
