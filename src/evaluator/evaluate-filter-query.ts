import type { FilterQuery } from '@/ast/ast-nodes'
import {
  setFilterQueryEvaluatorOnFuncExpr,
  setLogicalOrExprEvaluatorOnFuncExpr,
} from '@/evaluator/evaluate-function-expr'
import {
  evaluateLogicalOrExpr,
  setFilterQueryEvaluator as setFilterQueryEvaluatorOnLogicalExpr,
} from '@/evaluator/evaluate-logical-expr'
import { evaluateChildSegment, evaluateDescendantSegment } from '@/evaluator/evaluate-segments'
import type { JsonPathNode, JsonValue } from '@/types/public-types'

/**
 * Evaluate a FilterQuery (used inside test-expr or as a NodesType
 * function argument) against root and current. The query starts from
 * either the root or the current node depending on its base.
 */
export function evaluateFilterQuery(query: FilterQuery, root: JsonValue, current: JsonValue): readonly JsonPathNode[] {
  const startValue = query.base === 'root' ? root : current
  let nodelist: readonly JsonPathNode[] = [{ value: startValue, path: '$' }]

  for (const segment of query.segments) {
    if (segment.kind === 'child-segment') {
      const expanded: JsonPathNode[] = []
      for (const node of nodelist) {
        const matched = evaluateChildSegment(segment, node, root)
        for (const matchedNode of matched) {
          expanded.push(matchedNode)
        }
      }
      nodelist = expanded
    } else {
      // descendant-segment
      const expanded: JsonPathNode[] = []
      for (const node of nodelist) {
        const matched = evaluateDescendantSegment(segment, node, root)
        for (const matchedNode of matched) {
          expanded.push(matchedNode)
        }
      }
      nodelist = expanded
    }
  }

  return nodelist
}

// Register evaluators into the setter slots so that logical-expr and
// function-expr can dispatch filter-query and logical-or-expr evaluation
// using the full pipeline rather than the provisional inline implementation.
setFilterQueryEvaluatorOnLogicalExpr(evaluateFilterQuery)
setFilterQueryEvaluatorOnFuncExpr(evaluateFilterQuery)
setLogicalOrExprEvaluatorOnFuncExpr(evaluateLogicalOrExpr)
