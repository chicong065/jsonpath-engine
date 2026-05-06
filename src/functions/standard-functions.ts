import { JsonPathTypeError } from '@/errors/jsonpath-errors'
import {
  LogicalFalse,
  LogicalTrue,
  Nothing,
  isNodesType,
  type JsonPathFunctionExtension,
} from '@/functions/function-type-system'
import { translateIRegexp, validateIRegexp } from '@/i-regexp/i-regexp'

export type { JsonPathFunctionExtension } from '@/functions/function-type-system'

/**
 * RFC 9535 section 2.4.4. Returns the length of a string (Unicode
 * code-point count), array, or object. Returns Nothing for any other
 * ValueType including Nothing itself.
 */
export const lengthFunction: JsonPathFunctionExtension = {
  argTypes: ['ValueType'],
  resultType: 'ValueType',
  evaluate(value) {
    if (typeof value === 'string') {
      return [...value].length
    }
    if (Array.isArray(value)) {
      return value.length
    }
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      return Object.keys(value as Record<string, unknown>).length
    }
    return Nothing
  },
}

/**
 * RFC 9535 section 2.4.5. Returns the number of nodes in a NodesType
 * argument.
 */
export const countFunction: JsonPathFunctionExtension = {
  argTypes: ['NodesType'],
  resultType: 'ValueType',
  evaluate(nodes) {
    if (!isNodesType(nodes)) {
      return Nothing
    }
    return nodes.length
  },
}

/**
 * RFC 9535 section 2.4.6. Returns the value of a singleton node list,
 * or Nothing for any other size.
 */
export const valueFunction: JsonPathFunctionExtension = {
  argTypes: ['NodesType'],
  resultType: 'ValueType',
  evaluate(nodes) {
    if (!isNodesType(nodes)) {
      return Nothing
    }
    return nodes.length === 1 ? nodes[0]!.value : Nothing
  },
}

/**
 * Maximum number of distinct regex patterns retained in each cache. The
 * cap prevents unbounded growth in long-running processes that
 * accumulate many distinct user-supplied patterns.
 */
const REGEX_CACHE_LIMIT = 1000

const cachedAnchoredRegex: Map<string, RegExp> = new Map()
const cachedUnanchoredRegex: Map<string, RegExp> = new Map()

/**
 * Get a previously-compiled regex for `pattern` from `cache`, promoting
 * it to the most-recently-used position. If absent, call `compile`,
 * insert the result, and evict the oldest entry once the cache exceeds
 * `REGEX_CACHE_LIMIT`. The eviction policy is least-recently-used (LRU)
 * because Map iteration order is insertion order, and we delete-then-set
 * on every hit so reads renew an entry's recency.
 */
function getOrCompileRegex(cache: Map<string, RegExp>, pattern: string, compile: () => RegExp): RegExp {
  const cached = cache.get(pattern)
  if (cached !== undefined) {
    cache.delete(pattern)
    cache.set(pattern, cached)
    return cached
  }
  const compiled = compile()
  cache.set(pattern, compiled)
  if (cache.size > REGEX_CACHE_LIMIT) {
    const oldestKey = cache.keys().next().value
    if (oldestKey !== undefined) {
      cache.delete(oldestKey)
    }
  }
  return compiled
}

function compileMatchRegex(pattern: string): RegExp {
  return getOrCompileRegex(cachedAnchoredRegex, pattern, () => {
    validateIRegexp(pattern)
    const translated = translateIRegexp(pattern)
    return new RegExp(`^(?:${translated})$`, 'u')
  })
}

function compileSearchRegex(pattern: string): RegExp {
  return getOrCompileRegex(cachedUnanchoredRegex, pattern, () => {
    validateIRegexp(pattern)
    const translated = translateIRegexp(pattern)
    return new RegExp(translated, 'u')
  })
}

/**
 * RFC 9535 section 2.4.7. Full-string match using an i-regexp pattern.
 * Returns LogicalFalse if either argument is not a string or if the
 * pattern is not a valid i-regexp.
 */
export const matchFunction: JsonPathFunctionExtension = {
  argTypes: ['ValueType', 'ValueType'],
  resultType: 'LogicalType',
  evaluate(subject, pattern) {
    if (typeof subject !== 'string' || typeof pattern !== 'string') {
      return LogicalFalse
    }
    try {
      return compileMatchRegex(pattern).test(subject) ? LogicalTrue : LogicalFalse
    } catch (caught) {
      if (caught instanceof JsonPathTypeError) {
        return LogicalFalse
      }
      throw caught
    }
  },
}

/**
 * RFC 9535 section 2.4.8. Substring search using an i-regexp pattern.
 * Returns LogicalFalse if either argument is not a string or if the
 * pattern is not a valid i-regexp.
 */
export const searchFunction: JsonPathFunctionExtension = {
  argTypes: ['ValueType', 'ValueType'],
  resultType: 'LogicalType',
  evaluate(subject, pattern) {
    if (typeof subject !== 'string' || typeof pattern !== 'string') {
      return LogicalFalse
    }
    try {
      return compileSearchRegex(pattern).test(subject) ? LogicalTrue : LogicalFalse
    } catch (caught) {
      if (caught instanceof JsonPathTypeError) {
        return LogicalFalse
      }
      throw caught
    }
  },
}

/**
 * Register all five standard functions on the given registry. Used at
 * library startup to seed the registry. The registry is responsible
 * for tracking the standard names so users cannot re-register them.
 */
export function bootstrapStandardFunctions(
  register: (name: string, extension: JsonPathFunctionExtension) => void
): void {
  register('length', lengthFunction)
  register('count', countFunction)
  register('value', valueFunction)
  register('match', matchFunction)
  register('search', searchFunction)
}
