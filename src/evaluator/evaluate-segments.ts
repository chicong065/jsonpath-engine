import type { ChildSegment, DescendantSegment } from '@/ast/ast-nodes'
import { evaluateFilterSelector } from '@/evaluator/evaluate-filter-selector'
import { evaluateNonFilterSelector } from '@/evaluator/evaluate-selectors'
import { iterateChildNodes } from '@/evaluator/iterate-child-nodes'
import type { JsonPathNode, JsonValue } from '@/types/public-types'

/**
 * Apply a ChildSegment to a node. Each selector in the segment is
 * applied to the input node, and the per-selector results are
 * concatenated in selector order.
 */
export function evaluateChildSegment(
  segment: ChildSegment,
  node: JsonPathNode,
  root: JsonValue
): readonly JsonPathNode[] {
  const results: JsonPathNode[] = []
  for (const selector of segment.selectors) {
    if (selector.kind === 'filter-selector') {
      const matched = evaluateFilterSelector(selector, node, root)
      for (const matchedNode of matched) {
        results.push(matchedNode)
      }
    } else {
      const matched = evaluateNonFilterSelector(selector, node)
      for (const matchedNode of matched) {
        results.push(matchedNode)
      }
    }
  }
  return results
}

/**
 * Apply a DescendantSegment to a node. First produce the depth-first
 * preorder list of all descendants of the node (including the node
 * itself), then apply the segment's selectors at every visited node,
 * concatenating per-node and per-selector results.
 */
export function evaluateDescendantSegment(
  segment: DescendantSegment,
  node: JsonPathNode,
  root: JsonValue
): readonly JsonPathNode[] {
  const allDescendants: JsonPathNode[] = []
  collectDescendants(node, allDescendants)

  const results: JsonPathNode[] = []
  for (const descendantNode of allDescendants) {
    const childSegment = {
      kind: 'child-segment',
      selectors: segment.selectors,
      span: segment.span,
    } satisfies ChildSegment
    const matched = evaluateChildSegment(childSegment, descendantNode, root)
    for (const matchedNode of matched) {
      results.push(matchedNode)
    }
  }
  return results
}

/**
 * Collect all nodes reachable from the given node (including itself) in
 * depth-first preorder. Arrays are traversed in index order, objects in
 * insertion order.
 */
function collectDescendants(node: JsonPathNode, into: JsonPathNode[]): void {
  into.push(node)
  for (const childNode of iterateChildNodes(node)) {
    collectDescendants(childNode, into)
  }
}
