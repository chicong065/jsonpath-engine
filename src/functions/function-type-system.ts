import type { JsonPathNode, JsonValue } from '@/types/public-types'

/**
 * RFC 9535 sentinel for "no value", section 2.4.1. Distinct from JSON
 * null. Returned by functions and singular-query evaluations when no
 * value is present.
 */
export const Nothing: unique symbol = Symbol('jsonpath-engine.Nothing')

/**
 * RFC 9535 LogicalType true, distinct from a JSON boolean.
 */
export const LogicalTrue: unique symbol = Symbol('jsonpath-engine.LogicalTrue')

/**
 * RFC 9535 LogicalType false, distinct from a JSON boolean.
 */
export const LogicalFalse: unique symbol = Symbol('jsonpath-engine.LogicalFalse')

/**
 * The runtime ValueType from RFC 9535 section 2.4.1. A JSON value or
 * the Nothing sentinel.
 */
export type ValueType = JsonValue | typeof Nothing

/**
 * The runtime LogicalType from RFC 9535 section 2.4.1.
 */
export type LogicalType = typeof LogicalTrue | typeof LogicalFalse

/**
 * The runtime NodesType from RFC 9535 section 2.4.1.
 */
export type NodesType = readonly JsonPathNode[]

/**
 * Compile-time type tag used by the function registry to declare
 * argTypes and resultType.
 */
export type JsonPathFunctionType = 'ValueType' | 'LogicalType' | 'NodesType'

/**
 * Union of every runtime value a function extension can receive or
 * return. The actual shape per slot is determined by the corresponding
 * JsonPathFunctionType.
 */
export type JsonPathFunctionArg =
  | JsonValue
  | typeof Nothing
  | typeof LogicalTrue
  | typeof LogicalFalse
  | readonly JsonPathNode[]

/**
 * Map a `JsonPathFunctionType` tag to its corresponding runtime type.
 * Used by `defineFunction` to give user-supplied evaluators precise
 * argument and return types.
 */
export type RuntimeOf<Tag extends JsonPathFunctionType> = Tag extends 'ValueType'
  ? ValueType
  : Tag extends 'LogicalType'
    ? LogicalType
    : Tag extends 'NodesType'
      ? NodesType
      : never

/**
 * Shape of an extension registered with `registerFunction`. Use the
 * `defineFunction` builder to author one with full argument and return-
 * type narrowing instead of constructing this object directly.
 */
export type JsonPathFunctionExtension = {
  readonly argTypes: ReadonlyArray<JsonPathFunctionType>
  readonly resultType: JsonPathFunctionType
  evaluate(...args: JsonPathFunctionArg[]): JsonPathFunctionArg
}

/**
 * Returns true if the value is the LogicalTrue sentinel.
 */
export function isLogicalTrue(value: JsonPathFunctionArg): value is typeof LogicalTrue {
  return value === LogicalTrue
}

/**
 * Returns true if the value is the LogicalFalse sentinel.
 */
export function isLogicalFalse(value: JsonPathFunctionArg): value is typeof LogicalFalse {
  return value === LogicalFalse
}

/**
 * Returns true if the value is the Nothing sentinel.
 */
export function isNothing(value: JsonPathFunctionArg): value is typeof Nothing {
  return value === Nothing
}

/**
 * Returns true if the value is a NodesType (an array of JsonPathNode
 * objects). The check inspects the first element when the array is
 * non-empty. An empty array is treated as a NodesType because that is
 * the spec-defined runtime shape produced by the only sources of empty
 * arrays in this codebase: a filter-query that selects no nodes, or a
 * function declared with `resultType: "NodesType"` that returns an
 * empty nodelist.
 */
export function isNodesType(value: JsonPathFunctionArg): value is NodesType {
  if (!Array.isArray(value)) {
    return false
  }
  if (value.length === 0) {
    return true
  }
  const sample: unknown = value[0]
  if (sample === null || typeof sample !== 'object' || Array.isArray(sample)) {
    return false
  }
  const candidate = sample as { value?: unknown; path?: unknown }
  return 'value' in candidate && typeof candidate.path === 'string'
}

/**
 * RFC 9535 section 2.4.3 implicit conversion of a NodesType to a
 * ValueType. A nodelist of size 1 reduces to that node's value, any
 * other size becomes Nothing.
 */
export function nodelistToValue(nodes: NodesType): ValueType {
  return nodes.length === 1 ? nodes[0]!.value : Nothing
}

/**
 * Build a function extension whose `evaluate` parameters and return
 * value are precisely typed against the declared `argTypes` and
 * `resultType`. Compared with constructing a plain
 * `JsonPathFunctionExtension`, this helper narrows each parameter from
 * the broad `JsonPathFunctionArg` union to the specific
 * `ValueType | LogicalType | NodesType` declared at that position.
 *
 * @example
 * ```ts
 * import { defineFunction, LogicalFalse, LogicalTrue } from "jsonpath-engine"
 *
 * const startsWith = defineFunction({
 *   argTypes: ["ValueType", "ValueType"] as const,
 *   resultType: "LogicalType",
 *   evaluate(subject, prefix) {
 *     // subject and prefix are typed as ValueType (= JsonValue | typeof Nothing)
 *     if (typeof subject !== "string" || typeof prefix !== "string") {
 *       return LogicalFalse
 *     }
 *     return subject.startsWith(prefix) ? LogicalTrue : LogicalFalse
 *   },
 * })
 * ```
 */
export function defineFunction<
  Args extends ReadonlyArray<JsonPathFunctionType>,
  Result extends JsonPathFunctionType,
>(extension: {
  readonly argTypes: Args
  readonly resultType: Result
  evaluate(...args: { [Index in keyof Args]: RuntimeOf<Args[Index]> }): RuntimeOf<Result>
}): JsonPathFunctionExtension {
  // The user's `evaluate` has a strictly narrower signature than the
  // wider `JsonPathFunctionExtension.evaluate`. TypeScript's function
  // variance rules reject the direct assignment because parameter
  // narrowing is contravariant. The cast is sound because the registry
  // and evaluator always invoke `evaluate` with arguments matching the
  // declared `argTypes`, which is the same contract that lets the
  // typed builder narrow the parameter types in the first place.
  return extension as unknown as JsonPathFunctionExtension
}
