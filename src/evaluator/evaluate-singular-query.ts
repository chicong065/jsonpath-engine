import type { SingularQuery } from '@/ast/ast-nodes'
import { Nothing, isNothing, type ValueType } from '@/functions/function-type-system'
import type { JsonValue } from '@/types/public-types'

/**
 * Evaluate a SingularQuery against the root and current values, per
 * RFC 9535 sections 2.5 and 2.4.3. Walks name and index segments left
 * to right starting from the chosen base. Returns the single matched
 * JSON value, or the Nothing sentinel when any descent fails.
 */
export function evaluateSingularQuery(query: SingularQuery, root: JsonValue, current: JsonValue): ValueType {
  let node: ValueType = query.base === 'root' ? root : current

  for (const segment of query.segments) {
    if (isNothing(node)) {
      return Nothing
    }

    if (segment.kind === 'singular-name-segment') {
      if (node === null || typeof node !== 'object' || Array.isArray(node)) {
        return Nothing
      }
      const record = node as Record<string, JsonValue>
      if (!Object.prototype.hasOwnProperty.call(record, segment.name)) {
        return Nothing
      }
      node = record[segment.name] as JsonValue
      continue
    }

    if (segment.kind === 'singular-index-segment') {
      if (!Array.isArray(node)) {
        return Nothing
      }
      const arrayLength = node.length
      const resolvedIndex = segment.index >= 0 ? segment.index : arrayLength + segment.index
      if (resolvedIndex < 0 || resolvedIndex >= arrayLength) {
        return Nothing
      }
      node = node[resolvedIndex] as JsonValue
      continue
    }
  }

  return node
}
