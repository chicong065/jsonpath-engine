/**
 * Discriminator strings used by every AST node's `kind` field. Each
 * matches an ABNF production name from RFC 9535 Appendix A.
 */
export type AstKind =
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
