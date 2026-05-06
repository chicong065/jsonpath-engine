import type { BasicExpr, FilterQuery, FunctionExpr, LogicalOrExpr } from '@/ast/ast-nodes'
import { evaluateComparisonExpr } from '@/evaluator/evaluate-comparison-expr'
import { evaluateFunctionExpr } from '@/evaluator/evaluate-function-expr'
import {
  LogicalFalse,
  LogicalTrue,
  isLogicalFalse,
  isLogicalTrue,
  isNodesType,
  type LogicalType,
} from '@/functions/function-type-system'
import type { JsonPathNode, JsonValue } from '@/types/public-types'

type FilterQueryEvaluator = (query: FilterQuery, root: JsonValue, current: JsonValue) => readonly JsonPathNode[]

let filterQueryEvaluatorImpl: FilterQueryEvaluator | undefined

/**
 * Register the filter-query evaluator used by evaluateLogicalOrExpr when it
 * encounters a test-expr whose test is a filter-query. Called once by
 * evaluate-filter-query during module initialization to break the circular
 * import.
 *
 * @internal
 */
export function setFilterQueryEvaluator(implementation: FilterQueryEvaluator): void {
  filterQueryEvaluatorImpl = implementation
}

/**
 * Evaluate a LogicalOrExpr to LogicalTrue or LogicalFalse against the
 * given root and current values per RFC 9535 sections 2.3.5.1 and
 * 2.3.5.2.
 *
 * Operator precedence walks from the outermost `||` down through `&&`
 * and then individual `basic-expr` nodes. Both operators short-circuit:
 * `||` on the first LogicalTrue, `&&` on the first LogicalFalse.
 */
export function evaluateLogicalOrExpr(expr: LogicalOrExpr, root: JsonValue, current: JsonValue): LogicalType {
  for (const andExpr of expr.operands) {
    let andResult: LogicalType = LogicalTrue
    for (const basicExpr of andExpr.operands) {
      const basicResult = evaluateBasicExpr(basicExpr, root, current)
      if (isLogicalFalse(basicResult)) {
        andResult = LogicalFalse
        break
      }
    }
    if (isLogicalTrue(andResult)) {
      return LogicalTrue
    }
  }
  return LogicalFalse
}

function evaluateBasicExpr(expr: BasicExpr, root: JsonValue, current: JsonValue): LogicalType {
  switch (expr.kind) {
    case 'paren-expr': {
      const innerResult = evaluateLogicalOrExpr(expr.inner, root, current)
      if (expr.negated) {
        return isLogicalTrue(innerResult) ? LogicalFalse : LogicalTrue
      }
      return innerResult
    }

    case 'comparison-expr':
      return evaluateComparisonExpr(expr, root, current)

    case 'test-expr': {
      const rawResult = evaluateTestExprTarget(expr.test, root, current)
      if (expr.negated) {
        return isLogicalTrue(rawResult) ? LogicalFalse : LogicalTrue
      }
      return rawResult
    }
  }
}

function evaluateTestExprTarget(test: FilterQuery | FunctionExpr, root: JsonValue, current: JsonValue): LogicalType {
  if (test.kind === 'filter-query') {
    if (filterQueryEvaluatorImpl === undefined) {
      throw new Error(
        'evaluateLogicalOrExpr: filter-query evaluator not registered. Call setFilterQueryEvaluator first.'
      )
    }
    const nodelist = filterQueryEvaluatorImpl(test, root, current)
    return nodelist.length > 0 ? LogicalTrue : LogicalFalse
  }

  // function-expr: call the evaluator and interpret the result by its declared resultType
  const funcResult = evaluateFunctionExpr(test, root, current)

  if (isLogicalTrue(funcResult) || isLogicalFalse(funcResult)) {
    return funcResult
  }

  // NodesType result: treat as existence test (non-empty -> LogicalTrue)
  if (isNodesType(funcResult)) {
    return funcResult.length > 0 ? LogicalTrue : LogicalFalse
  }

  // ValueType result in a LogicalType test position is a well-typedness violation;
  // defensively return LogicalFalse.
  return LogicalFalse
}
