import { compile } from '@/api/compiled-jsonpath'
import type { JsonPathNode, JsonValue, NormalizedPath } from '@/types/public-types'

/**
 * Run a JSONPath query against a JSON document, returning the matched
 * values. Convenience over `compile(path).query(json)` for one-shot
 * use. Compiles the query each call, so prefer `compile` in hot loops.
 *
 * @example
 * ```ts
 * import { query } from "jsonpath-engine"
 * const titles = query(doc, "$.store.book[*].title")
 * ```
 */
export function query(json: JsonValue, path: string): JsonValue[] {
  return compile(path).query(json)
}

/**
 * Run a JSONPath query, returning the normalized path of every match.
 *
 * @example
 * ```ts
 * import { paths } from "jsonpath-engine"
 * const where = paths(doc, "$.store.book[?@.price < 10]")
 * ```
 */
export function paths(json: JsonValue, path: string): NormalizedPath[] {
  return compile(path).paths(json)
}

/**
 * Run a JSONPath query, returning a node list with both value and path.
 *
 * @example
 * ```ts
 * import { nodes } from "jsonpath-engine"
 * for (const { value, path } of nodes(doc, "$..*")) console.log(path, value)
 * ```
 */
export function nodes(json: JsonValue, path: string): JsonPathNode[] {
  return compile(path).nodes(json)
}

/**
 * Run a JSONPath query, returning the first matched value or undefined.
 *
 * @example
 * ```ts
 * import { first } from "jsonpath-engine"
 * const title = first(doc, "$.store.book[0].title")
 * ```
 */
export function first(json: JsonValue, path: string): JsonValue | undefined {
  return compile(path).first(json)
}

/**
 * Test whether a JSONPath query selects at least one node.
 *
 * @example
 * ```ts
 * import { exists } from "jsonpath-engine"
 * if (exists(doc, "$.store.book[?@.price < 10]")) // ...
 * ```
 */
export function exists(json: JsonValue, path: string): boolean {
  return compile(path).exists(json)
}
