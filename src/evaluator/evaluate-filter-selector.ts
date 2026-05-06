import type { FilterSelector } from '@/ast/ast-nodes'
import { evaluateLogicalOrExpr } from '@/evaluator/evaluate-logical-expr'
import { iterateChildNodes } from '@/evaluator/iterate-child-nodes'
import { isLogicalTrue } from '@/functions/function-type-system'
import type { JsonPathNode, JsonValue } from '@/types/public-types'

/**
 * Apply a FilterSelector against the children of a node. Returns the
 * subset of children whose filter expression evaluates to LogicalTrue.
 *
 * For an array node, children are elements in index order. For an object
 * node, children are values in insertion order. Primitive and null nodes
 * produce an empty result.
 */
export function evaluateFilterSelector(
  selector: FilterSelector,
  node: JsonPathNode,
  root: JsonValue
): readonly JsonPathNode[] {
  const matched: JsonPathNode[] = []
  for (const childNode of iterateChildNodes(node)) {
    const result = evaluateLogicalOrExpr(selector.expr, root, childNode.value)
    if (isLogicalTrue(result)) {
      matched.push(childNode)
    }
  }
  return matched
}
