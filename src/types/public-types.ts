/**
 * The set of JSON values, recursively defined per RFC 8259.
 */
export type JsonValue = null | string | number | boolean | JsonValue[] | { [key: string]: JsonValue }

/**
 * A canonical string form of a path that locates exactly one node from
 * the root of a JSON document. Format defined in RFC 9535 section 2.7.
 *
 * @example "$['store']['book'][0]['title']"
 */
export type NormalizedPath = string

/**
 * A node in a JSONPath result. Pairs the JSON value at the location with
 * the canonical path that reaches it.
 */
export type JsonPathNode = {
  readonly value: JsonValue
  readonly path: NormalizedPath
}

/**
 * Ordered list of nodes produced by evaluating a JSONPath query.
 */
export type Nodelist = readonly JsonPathNode[]
