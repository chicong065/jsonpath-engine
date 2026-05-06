import type { Comparable, FunctionExpr } from '@/ast/ast-nodes'
import { evaluateSingularQuery } from '@/evaluator/evaluate-singular-query'
import {
  Nothing,
  isNodesType,
  nodelistToValue,
  type JsonPathFunctionArg,
  type ValueType,
} from '@/functions/function-type-system'
import type { JsonValue } from '@/types/public-types'

type FunctionExprEvaluator = (expr: FunctionExpr, root: JsonValue, current: JsonValue) => JsonPathFunctionArg

let functionExprEvaluatorImpl: FunctionExprEvaluator | undefined

/**
 * Register the function-expr evaluator used by evaluateComparable when it
 * encounters a function-expr comparable. Called once by
 * evaluate-function-expr during module initialization. This avoids a
 * circular import at parse time while preserving live dispatch.
 *
 * @internal
 */
export function setFunctionExprEvaluator(implementation: FunctionExprEvaluator): void {
  functionExprEvaluatorImpl = implementation
}

/**
 * Evaluate a Comparable to a ValueType. Literals produce their JS
 * value. Singular queries resolve via evaluateSingularQuery. Function
 * expressions dispatch via evaluateFunctionExpr. The result of a
 * function with NodesType resultType is implicitly converted to a
 * ValueType per RFC 9535 section 2.4.3.
 *
 * @internal
 */
export function evaluateComparable(comparable: Comparable, root: JsonValue, current: JsonValue): ValueType {
  switch (comparable.kind) {
    case 'literal-number':
      return comparable.value
    case 'literal-string':
      return comparable.value
    case 'literal-true':
      return true
    case 'literal-false':
      return false
    case 'literal-null':
      return null
    case 'singular-query':
      return evaluateSingularQuery(comparable, root, current)
    case 'function-expr': {
      if (functionExprEvaluatorImpl === undefined) {
        throw new Error(
          'evaluateComparable: function-expr evaluator not registered. Call setFunctionExprEvaluator first.'
        )
      }
      const result = functionExprEvaluatorImpl(comparable, root, current)
      if (isNodesType(result)) {
        // NodesType result: apply implicit value() conversion per RFC 9535 section 2.4.3
        return nodelistToValue(result)
      }
      // LogicalType result in a comparable position is a well-typedness violation;
      // defensively return Nothing.
      if (typeof result === 'symbol') {
        return Nothing
      }
      return result as ValueType
    }
  }
}
