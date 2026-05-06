import { expectTypeOf } from 'expect-type'
import { describe, it } from 'vitest'

import type { JsonValue, NormalizedPath, JsonPathNode, Nodelist } from '@/types/public-types'

describe('public-types', () => {
  it('JsonValue includes the six JSON kinds', () => {
    expectTypeOf<null>().toMatchTypeOf<JsonValue>()
    expectTypeOf<string>().toMatchTypeOf<JsonValue>()
    expectTypeOf<number>().toMatchTypeOf<JsonValue>()
    expectTypeOf<boolean>().toMatchTypeOf<JsonValue>()
    expectTypeOf<JsonValue[]>().toMatchTypeOf<JsonValue>()
    expectTypeOf<{ [k: string]: JsonValue }>().toMatchTypeOf<JsonValue>()
  })

  it('NormalizedPath is a string brand', () => {
    expectTypeOf<NormalizedPath>().toMatchTypeOf<string>()
  })

  it('JsonPathNode pairs a value and a path', () => {
    expectTypeOf<JsonPathNode>().toEqualTypeOf<{
      readonly value: JsonValue
      readonly path: NormalizedPath
    }>()
  })

  it('Nodelist is a readonly array of JsonPathNode', () => {
    expectTypeOf<Nodelist>().toEqualTypeOf<readonly JsonPathNode[]>()
  })
})
