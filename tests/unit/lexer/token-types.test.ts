import { expectTypeOf } from 'expect-type'
import { describe, it } from 'vitest'

import type { Token, TokenKind } from '@/lexer/token-types'

describe('Token', () => {
  it('TokenKind covers every lexeme the parser consumes', () => {
    type Expected =
      | 'root-identifier'
      | 'current-node-identifier'
      | 'dot'
      | 'dot-dot'
      | 'lbracket'
      | 'rbracket'
      | 'lparen'
      | 'rparen'
      | 'comma'
      | 'colon'
      | 'star'
      | 'question'
      | 'bang'
      | 'and-and'
      | 'or-or'
      | 'eq-eq'
      | 'bang-eq'
      | 'lt'
      | 'le'
      | 'gt'
      | 'ge'
      | 'string-literal'
      | 'number-literal'
      | 'true'
      | 'false'
      | 'null'
      | 'name'
      | 'whitespace'
      | 'eof'
    expectTypeOf<TokenKind>().toEqualTypeOf<Expected>()
  })

  it('Token shape is kind, text, start, end', () => {
    expectTypeOf<Token>().toMatchTypeOf<{
      readonly kind: TokenKind
      readonly text: string
      readonly start: number
      readonly end: number
    }>()
  })
})
