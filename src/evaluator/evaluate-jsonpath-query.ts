// Import evaluate-filter-query to trigger its setter registrations, which wire
// the full filter-query pipeline into evaluate-logical-expr and
// evaluate-function-expr. Without this import the provisional inline evaluator
// would remain in place for filter-query arguments.
import '@/evaluator/evaluate-filter-query'

import type { JsonpathQuery } from '@/ast/ast-nodes'
import { evaluateChildSegment, evaluateDescendantSegment } from '@/evaluator/evaluate-segments'
import type { JsonPathNode, JsonValue } from '@/types/public-types'

/**
 * Evaluate a parsed JsonpathQuery against a root JSON value. Returns
 * the resulting Nodelist with values and provisional normalized paths
 * (full normalized-path construction lands in Task 39).
 */
export function evaluateJsonpathQuery(query: JsonpathQuery, root: JsonValue): readonly JsonPathNode[] {
  let nodelist: readonly JsonPathNode[] = [{ value: root, path: '$' }]

  for (const segment of query.segments) {
    if (segment.kind === 'child-segment') {
      const expanded: JsonPathNode[] = []
      for (const node of nodelist) {
        const matched = evaluateChildSegment(segment, node, root)
        for (const matchedNode of matched) {
          expanded.push(matchedNode)
        }
      }
      nodelist = expanded
    } else {
      // descendant-segment
      const expanded: JsonPathNode[] = []
      for (const node of nodelist) {
        const matched = evaluateDescendantSegment(segment, node, root)
        for (const matchedNode of matched) {
          expanded.push(matchedNode)
        }
      }
      nodelist = expanded
    }
  }

  return nodelist
}
