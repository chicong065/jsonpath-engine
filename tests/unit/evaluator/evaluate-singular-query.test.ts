import { describe, expect, it } from 'vitest'

import type { SingularQuery } from '@/ast/ast-nodes'
import { evaluateSingularQuery } from '@/evaluator/evaluate-singular-query'
import { Nothing } from '@/functions/function-type-system'

const span = { start: 0, end: 1 }

function makeRootQuery(segments: SingularQuery['segments']): SingularQuery {
  return { kind: 'singular-query', base: 'root', segments, span }
}

function makeCurrentQuery(segments: SingularQuery['segments']): SingularQuery {
  return { kind: 'singular-query', base: 'current', segments, span }
}

describe('evaluateSingularQuery', () => {
  it('bare $ returns the root value', () => {
    const root = { name: 'Alice' }
    const result = evaluateSingularQuery(makeRootQuery([]), root, {})
    expect(result).toBe(root)
  })

  it('bare @ returns the current value', () => {
    const current = { age: 30 }
    const result = evaluateSingularQuery(makeCurrentQuery([]), {}, current)
    expect(result).toBe(current)
  })

  it('single name segment descends into object property', () => {
    const root = { city: 'London' }
    const query = makeRootQuery([{ kind: 'singular-name-segment', name: 'city', span }])
    expect(evaluateSingularQuery(query, root, {})).toBe('London')
  })

  it('chained name segments descend through nested objects', () => {
    const root = { address: { street: 'Baker St' } }
    const query = makeRootQuery([
      { kind: 'singular-name-segment', name: 'address', span },
      { kind: 'singular-name-segment', name: 'street', span },
    ])
    expect(evaluateSingularQuery(query, root, {})).toBe('Baker St')
  })

  it('bracketed name segment works the same as dot name', () => {
    const root = { 'some-key': 42 }
    const query = makeRootQuery([{ kind: 'singular-name-segment', name: 'some-key', span }])
    expect(evaluateSingularQuery(query, root, {})).toBe(42)
  })

  it('index segment selects array element', () => {
    const root = { items: [10, 20, 30] }
    const query = makeRootQuery([
      { kind: 'singular-name-segment', name: 'items', span },
      { kind: 'singular-index-segment', index: 1, span },
    ])
    expect(evaluateSingularQuery(query, root, {})).toBe(20)
  })

  it('negative index wraps from end of array', () => {
    const root = [10, 20, 30]
    const query = makeRootQuery([{ kind: 'singular-index-segment', index: -1, span }])
    expect(evaluateSingularQuery(query, root, {})).toBe(30)
  })

  it('returns Nothing when name key is missing', () => {
    const root = { name: 'Bob' }
    const query = makeRootQuery([{ kind: 'singular-name-segment', name: 'missing', span }])
    expect(evaluateSingularQuery(query, root, {})).toBe(Nothing)
  })

  it('returns Nothing when descending into non-object with name segment', () => {
    const root = [1, 2, 3]
    const query = makeRootQuery([{ kind: 'singular-name-segment', name: 'foo', span }])
    expect(evaluateSingularQuery(query, root, {})).toBe(Nothing)
  })

  it('returns Nothing when descending into null with name segment', () => {
    const root = { data: null }
    const query = makeRootQuery([
      { kind: 'singular-name-segment', name: 'data', span },
      { kind: 'singular-name-segment', name: 'nested', span },
    ])
    expect(evaluateSingularQuery(query, root, {})).toBe(Nothing)
  })

  it('returns Nothing when index is out of range', () => {
    const root = [1, 2, 3]
    const query = makeRootQuery([{ kind: 'singular-index-segment', index: 10, span }])
    expect(evaluateSingularQuery(query, root, {})).toBe(Nothing)
  })

  it('returns Nothing when negative index is out of range', () => {
    const root = [1, 2, 3]
    const query = makeRootQuery([{ kind: 'singular-index-segment', index: -10, span }])
    expect(evaluateSingularQuery(query, root, {})).toBe(Nothing)
  })

  it('returns Nothing when index segment applied to non-array', () => {
    const root = { value: 5 }
    const query = makeRootQuery([{ kind: 'singular-index-segment', index: 0, span }])
    expect(evaluateSingularQuery(query, root, {})).toBe(Nothing)
  })

  it('current base uses the current value for resolution', () => {
    const current = { score: 99 }
    const query = makeCurrentQuery([{ kind: 'singular-name-segment', name: 'score', span }])
    expect(evaluateSingularQuery(query, {}, current)).toBe(99)
  })
})
