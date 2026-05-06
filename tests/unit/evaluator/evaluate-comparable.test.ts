// Import evaluate-function-expr to trigger registration of the function-expr evaluator
import '@/evaluator/evaluate-function-expr'

import { describe, expect, it } from 'vitest'

import type { Comparable } from '@/ast/ast-nodes'
import { evaluateComparable } from '@/evaluator/evaluate-comparable'
import { Nothing } from '@/functions/function-type-system'

const span = { start: 0, end: 1 }

describe('evaluateComparable - literals', () => {
  it('literal-number produces the numeric value', () => {
    const comparable = { kind: 'literal-number', value: 42, span } satisfies Comparable
    expect(evaluateComparable(comparable, {}, {})).toBe(42)
  })

  it('literal-number zero', () => {
    const comparable = { kind: 'literal-number', value: 0, span } satisfies Comparable
    expect(evaluateComparable(comparable, {}, {})).toBe(0)
  })

  it('literal-string produces the string value', () => {
    const comparable = { kind: 'literal-string', value: 'hello', span } satisfies Comparable
    expect(evaluateComparable(comparable, {}, {})).toBe('hello')
  })

  it('literal-string empty string', () => {
    const comparable = { kind: 'literal-string', value: '', span } satisfies Comparable
    expect(evaluateComparable(comparable, {}, {})).toBe('')
  })

  it('literal-true produces JS boolean true', () => {
    const comparable = { kind: 'literal-true', span } satisfies Comparable
    expect(evaluateComparable(comparable, {}, {})).toBe(true)
  })

  it('literal-false produces JS boolean false', () => {
    const comparable = { kind: 'literal-false', span } satisfies Comparable
    expect(evaluateComparable(comparable, {}, {})).toBe(false)
  })

  it('literal-null produces JS null', () => {
    const comparable = { kind: 'literal-null', span } satisfies Comparable
    expect(evaluateComparable(comparable, {}, {})).toBeNull()
  })
})

describe('evaluateComparable - singular-query', () => {
  it('delegates to evaluateSingularQuery for root base', () => {
    const root = { score: 99 }
    const comparable = {
      kind: 'singular-query',
      base: 'root',
      segments: [{ kind: 'singular-name-segment', name: 'score', span }],
      span,
    } satisfies Comparable
    expect(evaluateComparable(comparable, root, {})).toBe(99)
  })

  it('delegates to evaluateSingularQuery for current base', () => {
    const current = { tag: 'admin' }
    const comparable = {
      kind: 'singular-query',
      base: 'current',
      segments: [{ kind: 'singular-name-segment', name: 'tag', span }],
      span,
    } satisfies Comparable
    expect(evaluateComparable(comparable, {}, current)).toBe('admin')
  })

  it('returns Nothing when singular-query descends into missing key', () => {
    const comparable = {
      kind: 'singular-query',
      base: 'root',
      segments: [{ kind: 'singular-name-segment', name: 'missing', span }],
      span,
    } satisfies Comparable
    expect(evaluateComparable(comparable, {}, {})).toBe(Nothing)
  })
})

describe('evaluateComparable - function-expr dispatch (after Task 32)', () => {
  it('function-expr with ValueType result returns the function value', () => {
    const comparable = {
      kind: 'function-expr',
      name: 'length',
      args: [{ kind: 'literal-string', value: 'hello', span }],
      span,
    } satisfies Comparable
    expect(evaluateComparable(comparable, {}, {})).toBe(5)
  })

  it('function-expr returning Nothing propagates Nothing', () => {
    const comparable = {
      kind: 'function-expr',
      name: 'length',
      args: [{ kind: 'literal-null', span }],
      span,
    } satisfies Comparable
    expect(evaluateComparable(comparable, {}, {})).toBe(Nothing)
  })
})
