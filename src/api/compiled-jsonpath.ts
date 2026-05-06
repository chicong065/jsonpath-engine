import { evaluateJsonpathQuery } from '@/evaluator/evaluate-jsonpath-query'
import { parseJsonpathQuery } from '@/parser/parse-jsonpath-query'
import type { JsonPathNode, JsonValue, NormalizedPath } from '@/types/public-types'

/**
 * Reusable, pre-parsed JSONPath query. Construct via `compile(path)`.
 * Each method runs the same parsed AST against a JSON document so
 * compilation cost is paid once.
 *
 * @example
 * ```ts
 * import { compile } from "jsonpath-engine"
 * const titles = compile("$.store.book[*].title")
 * console.log(titles.query(doc))
 * ```
 */
export type CompiledJsonPath = {
  readonly source: string
  query(json: JsonValue): JsonValue[]
  paths(json: JsonValue): NormalizedPath[]
  nodes(json: JsonValue): JsonPathNode[]
  first(json: JsonValue): JsonValue | undefined
  exists(json: JsonValue): boolean
}

/**
 * Parse a JSONPath query string into a reusable CompiledJsonPath. The
 * compiler runs the parser plus the well-typedness check, so any
 * JsonPathSyntaxError or JsonPathTypeError is raised here, not on
 * evaluation.
 *
 * @example
 * ```ts
 * const compiled = compile("$.store.book[?@.price < 10]")
 * for (const document of documents) compiled.query(document)
 * ```
 */
export function compile(path: string): CompiledJsonPath {
  const ast = parseJsonpathQuery(path)
  return Object.freeze({
    source: path,
    query(json: JsonValue): JsonValue[] {
      return evaluateJsonpathQuery(ast, json).map((node) => node.value)
    },
    paths(json: JsonValue): NormalizedPath[] {
      return evaluateJsonpathQuery(ast, json).map((node) => node.path)
    },
    nodes(json: JsonValue): JsonPathNode[] {
      return [...evaluateJsonpathQuery(ast, json)]
    },
    first(json: JsonValue): JsonValue | undefined {
      const result = evaluateJsonpathQuery(ast, json)
      return result.length > 0 ? result[0]!.value : undefined
    },
    exists(json: JsonValue): boolean {
      return evaluateJsonpathQuery(ast, json).length > 0
    },
  })
}
