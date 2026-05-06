import { expectTypeOf } from 'expect-type'
import { describe, it } from 'vitest'

import type { AstKind } from '@/ast/ast-kinds'

describe('AstKind', () => {
  it('includes every ABNF production used in the AST', () => {
    type Expected =
      | 'jsonpath-query'
      | 'child-segment'
      | 'descendant-segment'
      | 'name-selector'
      | 'index-selector'
      | 'wildcard-selector'
      | 'slice-selector'
      | 'filter-selector'
      | 'logical-or-expr'
      | 'logical-and-expr'
      | 'paren-expr'
      | 'comparison-expr'
      | 'test-expr'
      | 'filter-query'
      | 'singular-query'
      | 'singular-name-segment'
      | 'singular-index-segment'
      | 'literal-number'
      | 'literal-string'
      | 'literal-true'
      | 'literal-false'
      | 'literal-null'
      | 'function-expr'

    expectTypeOf<AstKind>().toEqualTypeOf<Expected>()
  })
})
