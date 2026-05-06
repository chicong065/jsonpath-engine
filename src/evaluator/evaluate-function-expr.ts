import { lookupFunction } from '@/api/function-registry'
import type { FilterQuery, FunctionArgument, FunctionExpr, LogicalOrExpr } from '@/ast/ast-nodes'
import { setFunctionExprEvaluator } from '@/evaluator/evaluate-comparable'
import {
  LogicalFalse,
  LogicalTrue,
  isLogicalFalse,
  isLogicalTrue,
  isNodesType,
  nodelistToValue,
  type JsonPathFunctionArg,
  type LogicalType,
  type NodesType,
} from '@/functions/function-type-system'
import type { JsonPathNode, JsonValue } from '@/types/public-types'

type FilterQueryEvaluatorForFuncExpr = (
  query: FilterQuery,
  root: JsonValue,
  current: JsonValue
) => readonly JsonPathNode[]

type LogicalOrExprEvaluatorForFuncExpr = (expr: LogicalOrExpr, root: JsonValue, current: JsonValue) => LogicalType

let filterQueryEvaluatorImpl: FilterQueryEvaluatorForFuncExpr | undefined
let logicalOrExprEvaluatorImpl: LogicalOrExprEvaluatorForFuncExpr | undefined

/**
 * Register the filter-query evaluator used by evaluateFunctionExpr when it
 * resolves a filter-query argument in NodesType or ValueType position. Called
 * by evaluate-filter-query during module initialization to break the circular
 * import.
 *
 * @internal
 */
export function setFilterQueryEvaluatorOnFuncExpr(implementation: FilterQueryEvaluatorForFuncExpr): void {
  filterQueryEvaluatorImpl = implementation
}

/**
 * Register the logical-or-expr evaluator used by evaluateFunctionExpr when it
 * resolves a logical-or-expr argument in LogicalType position. Called by
 * evaluate-logical-expr during module initialization to break the circular
 * import.
 *
 * @internal
 */
export function setLogicalOrExprEvaluatorOnFuncExpr(implementation: LogicalOrExprEvaluatorForFuncExpr): void {
  logicalOrExprEvaluatorImpl = implementation
}

/**
 * Evaluate a FunctionExpr by resolving each argument to its declared
 * runtime type and dispatching via the registry. Errors thrown by a
 * user-supplied extension are wrapped through Error.cause and
 * rethrown as a generic Error.
 *
 * @internal
 */
export function evaluateFunctionExpr(expr: FunctionExpr, root: JsonValue, current: JsonValue): JsonPathFunctionArg {
  const extension = lookupFunction(expr.name)
  if (extension === undefined) {
    throw new Error(
      `evaluateFunctionExpr: function '${expr.name}' is not registered. Well-typedness should have caught this.`
    )
  }

  const resolvedArgs: JsonPathFunctionArg[] = []

  for (let argIndex = 0; argIndex < expr.args.length; argIndex++) {
    const arg = expr.args[argIndex]!
    const declaredType = extension.argTypes[argIndex]!
    resolvedArgs.push(resolveArgument(arg, declaredType, root, current))
  }

  try {
    return extension.evaluate(...resolvedArgs)
  } catch (thrown) {
    throw new Error(`evaluateFunctionExpr: function '${expr.name}' threw an error`, {
      cause: thrown,
    })
  }
}

function resolveArgument(
  arg: FunctionArgument,
  declaredType: 'ValueType' | 'LogicalType' | 'NodesType',
  root: JsonValue,
  current: JsonValue
): JsonPathFunctionArg {
  if (declaredType === 'ValueType') {
    return resolveValueTypeArg(arg, root, current)
  }

  if (declaredType === 'LogicalType') {
    return resolveLogicalTypeArg(arg, root, current)
  }

  // NodesType
  return resolveNodesTypeArg(arg, root, current)
}

function resolveValueTypeArg(arg: FunctionArgument, root: JsonValue, current: JsonValue): JsonPathFunctionArg {
  switch (arg.kind) {
    case 'literal-number':
      return arg.value
    case 'literal-string':
      return arg.value
    case 'literal-true':
      return true
    case 'literal-false':
      return false
    case 'literal-null':
      return null

    case 'function-expr': {
      const innerResult = evaluateFunctionExpr(arg, root, current)
      if (isNodesType(innerResult)) {
        // NodesType result: apply implicit value() conversion
        return nodelistToValue(innerResult)
      }
      return innerResult
    }

    case 'filter-query': {
      // A filter-query in a ValueType position. Evaluated as a nodelist then
      // converted via the implicit value() rule (singleton -> value, else Nothing).
      if (filterQueryEvaluatorImpl === undefined) {
        throw new Error(
          'evaluateFunctionExpr: filter-query evaluator not registered. Call setFilterQueryEvaluatorOnFuncExpr first.'
        )
      }
      const nodelist = filterQueryEvaluatorImpl(arg, root, current)
      return nodelistToValue(nodelist)
    }

    case 'logical-or-expr':
      // A LogicalOrExpr cannot appear in a ValueType position per well-typedness.
      throw new Error('evaluateFunctionExpr: unexpected logical-or-expr in ValueType argument position')
  }
}

function resolveLogicalTypeArg(arg: FunctionArgument, root: JsonValue, current: JsonValue): JsonPathFunctionArg {
  switch (arg.kind) {
    case 'logical-or-expr': {
      if (logicalOrExprEvaluatorImpl === undefined) {
        throw new Error(
          'evaluateFunctionExpr: logical-or-expr evaluator not registered. Call setLogicalOrExprEvaluatorOnFuncExpr first.'
        )
      }
      return logicalOrExprEvaluatorImpl(arg, root, current)
    }

    case 'filter-query': {
      // A filter-query in LogicalType position: existence test.
      if (filterQueryEvaluatorImpl === undefined) {
        throw new Error(
          'evaluateFunctionExpr: filter-query evaluator not registered. Call setFilterQueryEvaluatorOnFuncExpr first.'
        )
      }
      const nodelist = filterQueryEvaluatorImpl(arg, root, current)
      return nodelist.length > 0 ? LogicalTrue : LogicalFalse
    }

    case 'function-expr': {
      const innerResult = evaluateFunctionExpr(arg, root, current)
      if (isLogicalTrue(innerResult) || isLogicalFalse(innerResult)) {
        return innerResult
      }
      // A NodesType or ValueType result in LogicalType position is a
      // well-typedness violation; defensively return LogicalFalse.
      return LogicalFalse
    }

    // These cannot appear in LogicalType position per well-typedness.
    case 'literal-number':
    case 'literal-string':
    case 'literal-true':
    case 'literal-false':
    case 'literal-null':
      return LogicalFalse
  }
}

function resolveNodesTypeArg(arg: FunctionArgument, root: JsonValue, current: JsonValue): JsonPathFunctionArg {
  switch (arg.kind) {
    case 'filter-query': {
      if (filterQueryEvaluatorImpl === undefined) {
        throw new Error(
          'evaluateFunctionExpr: filter-query evaluator not registered. Call setFilterQueryEvaluatorOnFuncExpr first.'
        )
      }
      // NodesType is a member of the JsonPathFunctionArg union, so the
      // widening assignment is direct and type-safe.
      return filterQueryEvaluatorImpl(arg, root, current)
    }

    case 'function-expr': {
      // A function expression whose resultType is NodesType.
      const innerResult = evaluateFunctionExpr(arg, root, current)
      if (isNodesType(innerResult)) {
        return innerResult
      }
      // Unexpected: wrap as empty nodelist to avoid a crash.
      const empty: NodesType = []
      return empty
    }

    // These cannot appear in NodesType position per well-typedness.
    case 'logical-or-expr':
    case 'literal-number':
    case 'literal-string':
    case 'literal-true':
    case 'literal-false':
    case 'literal-null': {
      const empty: NodesType = []
      return empty
    }
  }
}

// Register this evaluator with evaluate-comparable so it can dispatch
// function-expr nodes in comparable position using live bindings.
setFunctionExprEvaluator(evaluateFunctionExpr)
