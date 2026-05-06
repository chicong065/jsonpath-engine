/**
 * Discriminator for every token kind the lexer can produce.
 */
export type TokenKind =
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

/**
 * A single lexeme produced by the tokenizer.
 *
 * For `string-literal`, `text` is the raw source slice including quotes
 * and escapes. The decoded value is computed at parse time.
 *
 * For `number-literal`, `text` is the raw source slice.
 *
 * For `name`, `text` is the identifier as written.
 */
export type Token = {
  readonly kind: TokenKind
  readonly text: string
  readonly start: number
  readonly end: number
}
