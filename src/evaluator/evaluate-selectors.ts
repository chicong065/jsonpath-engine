import type { Selector } from '@/ast/ast-nodes'
import { iterateChildNodes } from '@/evaluator/iterate-child-nodes'
import { appendIndex, appendName } from '@/normalized-path/build-normalized-path'
import type { JsonPathNode, JsonValue } from '@/types/public-types'

/**
 * Apply one selector to a single input node and return the matched
 * sub-nodes. Does NOT handle FilterSelector, see evaluate-filter-selector
 * for that.
 */
export function evaluateNonFilterSelector(
  selector: Exclude<Selector, { kind: 'filter-selector' }>,
  node: JsonPathNode
): readonly JsonPathNode[] {
  switch (selector.kind) {
    case 'name-selector':
      return evaluateNameSelector(selector.name, node)
    case 'index-selector':
      return evaluateIndexSelector(selector.index, node)
    case 'wildcard-selector':
      return evaluateWildcardSelector(node)
    case 'slice-selector':
      return evaluateSliceSelector(selector.start, selector.end, selector.step, node)
  }
}

function evaluateNameSelector(name: string, node: JsonPathNode): readonly JsonPathNode[] {
  const nodeValue = node.value
  if (nodeValue === null || typeof nodeValue !== 'object' || Array.isArray(nodeValue)) {
    return []
  }
  const record = nodeValue as Record<string, JsonValue>
  if (!Object.prototype.hasOwnProperty.call(record, name)) {
    return []
  }
  return [{ value: record[name] as JsonValue, path: appendName(node.path, name) }]
}

function evaluateIndexSelector(index: number, node: JsonPathNode): readonly JsonPathNode[] {
  const nodeValue = node.value
  if (!Array.isArray(nodeValue)) {
    return []
  }
  const arrayLength = nodeValue.length
  const resolvedIndex = index >= 0 ? index : arrayLength + index
  if (resolvedIndex < 0 || resolvedIndex >= arrayLength) {
    return []
  }
  return [{ value: nodeValue[resolvedIndex] as JsonValue, path: appendIndex(node.path, resolvedIndex) }]
}

function evaluateWildcardSelector(node: JsonPathNode): readonly JsonPathNode[] {
  return [...iterateChildNodes(node)]
}

/**
 * RFC 9535 section 2.3.4.2 slice algorithm. Defaults depend on step direction.
 * Step zero yields an empty result. Negative indices in start/end are
 * normalized relative to the array length.
 */
function evaluateSliceSelector(
  start: number | null,
  end: number | null,
  step: number | null,
  node: JsonPathNode
): readonly JsonPathNode[] {
  if (!Array.isArray(node.value)) {
    return []
  }
  const arrayLength = node.value.length
  const resolvedStep = step ?? 1
  if (resolvedStep === 0) {
    return []
  }

  let resolvedStart: number
  let resolvedEnd: number

  if (resolvedStep >= 0) {
    resolvedStart = start === null ? 0 : normalizeIndex(start, arrayLength)
    resolvedEnd = end === null ? arrayLength : normalizeIndex(end, arrayLength)
    resolvedStart = Math.max(0, Math.min(resolvedStart, arrayLength))
    resolvedEnd = Math.max(0, Math.min(resolvedEnd, arrayLength))
  } else {
    resolvedStart = start === null ? arrayLength - 1 : normalizeIndex(start, arrayLength)
    resolvedEnd = end === null ? -arrayLength - 1 : normalizeIndex(end, arrayLength)
    resolvedStart = Math.max(-1, Math.min(resolvedStart, arrayLength - 1))
    resolvedEnd = Math.max(-1, Math.min(resolvedEnd, arrayLength - 1))
  }

  const results: JsonPathNode[] = []
  const hasMore =
    resolvedStep > 0
      ? (currentIndex: number) => currentIndex < resolvedEnd
      : (currentIndex: number) => currentIndex > resolvedEnd
  for (let currentIndex = resolvedStart; hasMore(currentIndex); currentIndex += resolvedStep) {
    results.push({
      value: node.value[currentIndex] as JsonValue,
      path: appendIndex(node.path, currentIndex),
    })
  }
  return results
}

/**
 * Normalize a raw index against the array length: negative indices count
 * from the end. The result is not clamped here; clamping is done by the
 * caller.
 */
function normalizeIndex(index: number, arrayLength: number): number {
  return index >= 0 ? index : arrayLength + index
}
