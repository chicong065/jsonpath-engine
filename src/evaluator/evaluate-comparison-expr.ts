import type { ComparisonExpr } from '@/ast/ast-nodes'
import { evaluateComparable } from '@/evaluator/evaluate-comparable'
import {
  LogicalFalse,
  LogicalTrue,
  isNothing,
  type LogicalType,
  type ValueType,
} from '@/functions/function-type-system'
import type { JsonValue } from '@/types/public-types'

/**
 * Evaluate a ComparisonExpr to LogicalTrue or LogicalFalse per the
 * comparison rules in RFC 9535 section 2.3.5.2.2.
 */
export function evaluateComparisonExpr(expr: ComparisonExpr, root: JsonValue, current: JsonValue): LogicalType {
  const leftValue = evaluateComparable(expr.left, root, current)
  const rightValue = evaluateComparable(expr.right, root, current)

  if (expr.operator === '==') {
    return jsonValuesEqual(leftValue, rightValue) ? LogicalTrue : LogicalFalse
  }

  if (expr.operator === '!=') {
    return jsonValuesEqual(leftValue, rightValue) ? LogicalFalse : LogicalTrue
  }

  // Ordering operators (<, <=, >, >=).
  //
  // RFC 9535 section 2.3.5.2.2 (with CTS confirmation):
  //   - Strict ordering (< and >) is defined for same-type numbers or strings.
  //   - `<=` and `>=` are defined as `(< OR ==)` and `(> OR ==)` respectively,
  //     where `==` uses the full jsonValuesEqual semantics. This means
  //     `null <= null`, `true <= true`, and `false <= false` all return true
  //     (via the equality component).
  //   - Nothing yields false for all ordering operators.
  if (isNothing(leftValue) || isNothing(rightValue)) {
    return LogicalFalse
  }

  const strictLessThan = computeStrictLessThan(leftValue, rightValue)

  if (expr.operator === '<') {
    return strictLessThan ? LogicalTrue : LogicalFalse
  }
  if (expr.operator === '>') {
    return computeStrictLessThan(rightValue, leftValue) ? LogicalTrue : LogicalFalse
  }
  // <= is (< OR ==), and >= is (> OR ==).
  const equal = jsonValuesEqual(leftValue, rightValue)
  if (expr.operator === '<=') {
    return strictLessThan || equal ? LogicalTrue : LogicalFalse
  }
  // ">="
  return computeStrictLessThan(rightValue, leftValue) || equal ? LogicalTrue : LogicalFalse
}

/**
 * Evaluate `left < right` for orderable types: number (numeric) and
 * string (lexicographic). Returns false for all other type combinations.
 */
function computeStrictLessThan(leftValue: ValueType, rightValue: ValueType): boolean {
  if (typeof leftValue === 'number' && typeof rightValue === 'number') {
    return leftValue < rightValue
  }
  if (typeof leftValue === 'string' && typeof rightValue === 'string') {
    return leftValue < rightValue
  }
  return false
}

/**
 * Deep equality for JSON values per RFC 9535 section 2.3.5.2.2.
 * - Nothing equals only Nothing.
 * - Different JSON kinds yield false.
 * - Numbers, strings, booleans use strict equality (===).
 * - Null equals null.
 * - Arrays: same length, element-by-element recursion.
 * - Objects: same keys, key-by-key recursion (order does not matter).
 */
function jsonValuesEqual(leftValue: ValueType, rightValue: ValueType): boolean {
  if (isNothing(leftValue) && isNothing(rightValue)) {
    return true
  }
  if (isNothing(leftValue) || isNothing(rightValue)) {
    return false
  }

  if (leftValue === null && rightValue === null) {
    return true
  }
  if (leftValue === null || rightValue === null) {
    return false
  }

  const leftKind = kindOf(leftValue)
  const rightKind = kindOf(rightValue)
  if (leftKind !== rightKind) {
    return false
  }

  if (leftKind === 'number' || leftKind === 'string' || leftKind === 'boolean') {
    return leftValue === rightValue
  }

  if (leftKind === 'array') {
    const leftArr = leftValue as JsonValue[]
    const rightArr = rightValue as JsonValue[]
    if (leftArr.length !== rightArr.length) {
      return false
    }
    for (let elementIndex = 0; elementIndex < leftArr.length; elementIndex++) {
      if (!jsonValuesEqual(leftArr[elementIndex]!, rightArr[elementIndex]!)) {
        return false
      }
    }
    return true
  }

  // object
  const leftObj = leftValue as Record<string, JsonValue>
  const rightObj = rightValue as Record<string, JsonValue>
  const leftKeys = Object.keys(leftObj)
  const rightKeys = Object.keys(rightObj)
  if (leftKeys.length !== rightKeys.length) {
    return false
  }
  for (const key of leftKeys) {
    if (!Object.prototype.hasOwnProperty.call(rightObj, key)) {
      return false
    }
    if (!jsonValuesEqual(leftObj[key]!, rightObj[key]!)) {
      return false
    }
  }
  return true
}

type JsonKind = 'number' | 'string' | 'boolean' | 'null' | 'array' | 'object'

function kindOf(value: Exclude<JsonValue, null>): JsonKind {
  if (typeof value === 'number') {
    return 'number'
  }
  if (typeof value === 'string') {
    return 'string'
  }
  if (typeof value === 'boolean') {
    return 'boolean'
  }
  if (Array.isArray(value)) {
    return 'array'
  }
  return 'object'
}
