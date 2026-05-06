import type { FilterQuery, Segment } from '@/ast/ast-nodes'
import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import { parseSegmentOrNull } from '@/parser/parse-segments'
import type { ParserState } from '@/parser/parser-state'
import { advance } from '@/parser/parser-state'
import { peek } from '@/parser/parser-state'

/**
 * Parse a `filter-query` per RFC 9535 ABNF. Either a relative query
 * starting with `@` or an absolute query starting with `$`, followed by
 * any number of segments. Used as a logical existence test inside
 * test-expr and as a NodesType argument inside function-expr.
 */
export function parseFilterQuery(state: ParserState): FilterQuery {
  const head = peek(state)
  let base: 'root' | 'current'

  if (head.kind === 'root-identifier') {
    base = 'root'
    advance(state)
  } else if (head.kind === 'current-node-identifier') {
    base = 'current'
    advance(state)
  } else {
    throw new JsonPathSyntaxError("expected '$' or '@' to begin filter-query", {
      query: state.query,
      start: head.start,
      end: head.end,
      code: 'expected-segment',
    })
  }

  const start = head.start
  const segments: Segment[] = []

  while (true) {
    const segment = parseSegmentOrNull(state)
    if (segment === null) {
      break
    }
    segments.push(segment)
  }

  const lastSpan = segments.length === 0 ? { start: head.start, end: head.end } : segments[segments.length - 1]!.span
  const span = { start, end: lastSpan.end }
  return { kind: 'filter-query', base, segments, span }
}
