import { appendIndex, appendName } from '@/normalized-path/build-normalized-path'
import type { JsonPathNode, JsonValue } from '@/types/public-types'

/**
 * Yield each child of the given node as a fully-formed JsonPathNode in
 * spec order. Array elements come in index order, object members in
 * insertion order, with each child's path extended via appendIndex or
 * appendName as appropriate. Primitives and null produce no children.
 *
 * Used by every evaluator that visits the children of a node, including
 * the wildcard selector, the filter selector, and the descendant-segment
 * traversal.
 *
 * @example
 * ```ts
 * for (const child of iterateChildNodes(node)) {
 *   // child.value is the JsonValue, child.path is the canonical path
 * }
 * ```
 */
export function* iterateChildNodes(node: JsonPathNode): Generator<JsonPathNode> {
  const value = node.value

  if (Array.isArray(value)) {
    for (let arrayIndex = 0; arrayIndex < value.length; arrayIndex++) {
      yield {
        value: value[arrayIndex] as JsonValue,
        path: appendIndex(node.path, arrayIndex),
      }
    }
    return
  }

  if (value !== null && typeof value === 'object') {
    for (const [key, childValue] of Object.entries(value as Record<string, JsonValue>)) {
      yield {
        value: childValue,
        path: appendName(node.path, key),
      }
    }
  }
}
