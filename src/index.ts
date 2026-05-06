export type { JsonValue, NormalizedPath, JsonPathNode, Nodelist } from '@/types/public-types'

export {
  Nothing,
  LogicalTrue,
  LogicalFalse,
  isNothing,
  isLogicalTrue,
  isLogicalFalse,
  isNodesType,
  nodelistToValue,
  defineFunction,
} from '@/functions/function-type-system'

export type {
  ValueType,
  LogicalType,
  NodesType,
  JsonPathFunctionType,
  JsonPathFunctionArg,
  JsonPathFunctionExtension,
  RuntimeOf,
} from '@/functions/function-type-system'

export {
  JsonPathSyntaxError,
  JsonPathTypeError,
  JsonPathFunctionError,
  formatJsonPathError,
} from '@/errors/jsonpath-errors'

export type {
  JsonPathSyntaxErrorCode,
  JsonPathTypeErrorCode,
  JsonPathFunctionErrorCode,
} from '@/errors/jsonpath-errors'

export { query, paths, nodes, first, exists } from '@/api/functional-helpers'

export { compile } from '@/api/compiled-jsonpath'

export type { CompiledJsonPath } from '@/api/compiled-jsonpath'

export { registerFunction, unregisterFunction, listFunctions } from '@/api/function-registry'
