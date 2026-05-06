import { JsonPathFunctionError } from '@/errors/jsonpath-errors'
import { bootstrapStandardFunctions, type JsonPathFunctionExtension } from '@/functions/standard-functions'

const STANDARD_NAMES = new Set(['length', 'count', 'value', 'match', 'search'])

const FUNCTION_NAME_PATTERN = /^[a-z][a-z0-9_]*$/

const VALID_FUNCTION_TYPES = new Set(['ValueType', 'LogicalType', 'NodesType'])

const registry: Map<string, JsonPathFunctionExtension> = new Map()

bootstrapStandardFunctions((name, extension) => {
  registry.set(name, extension)
})

function validateExtensionShape(name: string, extension: JsonPathFunctionExtension): void {
  const raw = extension as Record<string, unknown>
  if (!Array.isArray(raw['argTypes'])) {
    throw new JsonPathFunctionError(`function '${name}' extension has invalid argTypes: must be an array`, {
      functionName: name,
      code: 'invalid-extension-shape',
    })
  }
  for (const argType of raw['argTypes'] as unknown[]) {
    if (!VALID_FUNCTION_TYPES.has(argType as string)) {
      throw new JsonPathFunctionError(
        `function '${name}' extension has invalid argType '${String(argType)}': must be ValueType, LogicalType, or NodesType`,
        { functionName: name, code: 'invalid-extension-shape' }
      )
    }
  }
  if (!VALID_FUNCTION_TYPES.has(raw['resultType'] as string)) {
    throw new JsonPathFunctionError(
      `function '${name}' extension has invalid resultType '${String(raw['resultType'])}': must be ValueType, LogicalType, or NodesType`,
      { functionName: name, code: 'invalid-extension-shape' }
    )
  }
  if (typeof raw['evaluate'] !== 'function') {
    throw new JsonPathFunctionError(`function '${name}' extension is missing a callable evaluate property`, {
      functionName: name,
      code: 'invalid-extension-shape',
    })
  }
}

/**
 * Register a custom function extension under the given name. Throws
 * JsonPathFunctionError if the name is invalid, reserved, already
 * registered, or if the extension shape is malformed.
 */
export function registerFunction(name: string, extension: JsonPathFunctionExtension): void {
  if (!FUNCTION_NAME_PATTERN.test(name)) {
    throw new JsonPathFunctionError(`'${name}' is not a valid function name: must match [a-z][a-z0-9_]*`, {
      functionName: name,
      code: 'invalid-function-name',
    })
  }
  if (STANDARD_NAMES.has(name)) {
    throw new JsonPathFunctionError(`'${name}' is a reserved standard function name and cannot be re-registered`, {
      functionName: name,
      code: 'reserved-function-name',
    })
  }
  if (registry.has(name)) {
    throw new JsonPathFunctionError(`function '${name}' is already registered`, {
      functionName: name,
      code: 'already-registered',
    })
  }
  validateExtensionShape(name, extension)
  registry.set(name, extension)
}

/**
 * Remove a previously-registered custom function extension. Returns
 * true if a function was removed, false if the name was not in the
 * registry. Standard names cannot be removed and return false.
 */
export function unregisterFunction(name: string): boolean {
  if (STANDARD_NAMES.has(name)) {
    return false
  }
  return registry.delete(name)
}

/**
 * Snapshot the names currently registered, in insertion order.
 */
export function listFunctions(): readonly string[] {
  return [...registry.keys()]
}

/**
 * Look up a registered extension by name. Used internally by the
 * well-typedness check and the evaluator. Returns undefined when the
 * name is not registered.
 */
export function lookupFunction(name: string): JsonPathFunctionExtension | undefined {
  return registry.get(name)
}
