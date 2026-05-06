/**
 * Inclusive start and exclusive end UTF-16 code-unit offsets in the
 * original query string. Attached to every AST node so that errors
 * raised during parsing or type-checking can point at the offending
 * substring.
 */
export type SourceSpan = {
  readonly start: number
  readonly end: number
}

/**
 * Root AST node, produced by parsing a `jsonpath-query` per RFC 9535
 * Appendix A. Carries the ordered list of segments that follow the
 * root identifier.
 */
export type JsonpathQuery = {
  readonly kind: 'jsonpath-query'
  readonly segments: readonly Segment[]
  readonly span: SourceSpan
}

/**
 * Either a child segment (`[ ... ]` or `.foo` or `.*`) or a descendant
 * segment (`..[ ... ]` or `..foo` or `..*`).
 */
export type Segment = ChildSegment | DescendantSegment

/**
 * A segment that selects directly from its input nodes. Produced by the
 * bracketed selection form `[selector1, selector2, ...]` and by the
 * member-name shorthand forms `.name` and `.*`.
 */
export type ChildSegment = {
  readonly kind: 'child-segment'
  readonly selectors: readonly Selector[]
  readonly span: SourceSpan
}

/**
 * A segment that recursively descends into the input nodes and applies
 * its selectors at every reachable node. Produced by the `..` forms.
 */
export type DescendantSegment = {
  readonly kind: 'descendant-segment'
  readonly selectors: readonly Selector[]
  readonly span: SourceSpan
}

/**
 * Any of the five selector forms the spec defines inside a segment.
 */
export type Selector = NameSelector | IndexSelector | WildcardSelector | SliceSelector | FilterSelector

/**
 * Selects an object member by name.
 */
export type NameSelector = {
  readonly kind: 'name-selector'
  readonly name: string
  readonly span: SourceSpan
}

/**
 * Selects an array element by signed index. Negative indices count
 * from the end of the array.
 */
export type IndexSelector = {
  readonly kind: 'index-selector'
  readonly index: number
  readonly span: SourceSpan
}

/**
 * Selects every member of an object or every element of an array.
 */
export type WildcardSelector = {
  readonly kind: 'wildcard-selector'
  readonly span: SourceSpan
}

/**
 * Selects a contiguous range of array elements per RFC 9535 section
 * 2.3.4. Each of `start`, `end`, and `step` is `null` when omitted in
 * the source. Defaults are computed at evaluation time based on the
 * step direction and the array length.
 */
export type SliceSelector = {
  readonly kind: 'slice-selector'
  readonly start: number | null
  readonly end: number | null
  readonly step: number | null
  readonly span: SourceSpan
}

/**
 * Selects every input node whose evaluation of `expr` against itself
 * yields the spec's `LogicalTrue`.
 */
export type FilterSelector = {
  readonly kind: 'filter-selector'
  readonly expr: LogicalOrExpr
  readonly span: SourceSpan
}

/**
 * Top-level filter expression, a sequence of `LogicalAndExpr` joined by
 * the `||` operator. A single-operand list represents an expression
 * with no `||`. Short-circuits at evaluation time.
 */
export type LogicalOrExpr = {
  readonly kind: 'logical-or-expr'
  readonly operands: readonly LogicalAndExpr[]
  readonly span: SourceSpan
}

/**
 * Sequence of `BasicExpr` joined by `&&`. A single-operand list
 * represents an expression with no `&&`. Short-circuits at evaluation
 * time.
 */
export type LogicalAndExpr = {
  readonly kind: 'logical-and-expr'
  readonly operands: readonly BasicExpr[]
  readonly span: SourceSpan
}

/**
 * One element of a logical-and chain. Either a parenthesized sub-expr,
 * a comparison, or an existence or function-based test.
 */
export type BasicExpr = ParenExpr | ComparisonExpr | TestExpr

/**
 * A parenthesized logical sub-expression with optional negation. The
 * `negated` flag captures a leading `!` before the opening paren.
 */
export type ParenExpr = {
  readonly kind: 'paren-expr'
  readonly negated: boolean
  readonly inner: LogicalOrExpr
  readonly span: SourceSpan
}

/**
 * Compares two `Comparable` values per RFC 9535 section 2.3.5. The
 * comparison rules are subtle for cross-type and ordering operators,
 * see the evaluator for details.
 */
export type ComparisonExpr = {
  readonly kind: 'comparison-expr'
  readonly operator: ComparisonOperator
  readonly left: Comparable
  readonly right: Comparable
  readonly span: SourceSpan
}

/**
 * The six comparison operators allowed in a filter expression.
 */
export type ComparisonOperator = '==' | '!=' | '<' | '>' | '<=' | '>='

/**
 * Existence test or function-based logical test, optionally negated.
 * If `test` is a `FilterQuery`, the test passes when the query yields
 * a non-empty nodelist. If `test` is a `FunctionExpr`, the function
 * must have `resultType: "LogicalType"` (well-typedness check).
 */
export type TestExpr = {
  readonly kind: 'test-expr'
  readonly negated: boolean
  readonly test: FilterQuery | FunctionExpr
  readonly span: SourceSpan
}

/**
 * A query usable as an existence test or as a `NodesType` argument to
 * a function extension. May start with `$` (absolute) or `@` (relative
 * to the current node of the enclosing filter selector).
 */
export type FilterQuery = {
  readonly kind: 'filter-query'
  readonly base: 'root' | 'current'
  readonly segments: readonly Segment[]
  readonly span: SourceSpan
}

/**
 * Restricted query usable as a `Comparable`. Only name and index
 * segments are allowed, no wildcard, slice, or filter selector. The
 * restriction is enforced at parse time.
 */
export type SingularQuery = {
  readonly kind: 'singular-query'
  readonly base: 'root' | 'current'
  readonly segments: readonly SingularQuerySegment[]
  readonly span: SourceSpan
}

/**
 * One step of a singular query, either by name or by integer index.
 */
export type SingularQuerySegment = SingularNameSegment | SingularIndexSegment

/**
 * Step into an object member by name inside a singular query.
 */
export type SingularNameSegment = {
  readonly kind: 'singular-name-segment'
  readonly name: string
  readonly span: SourceSpan
}

/**
 * Step into an array element by signed index inside a singular query.
 */
export type SingularIndexSegment = {
  readonly kind: 'singular-index-segment'
  readonly index: number
  readonly span: SourceSpan
}

/**
 * Operand of a `ComparisonExpr` or a function argument that requires
 * a `ValueType`.
 */
export type Comparable = Literal | SingularQuery | FunctionExpr

/**
 * One of the five literal forms (number, string, true, false, null).
 */
export type Literal = LiteralNumber | LiteralString | LiteralTrue | LiteralFalse | LiteralNull

/**
 * Numeric literal. The `value` is the parsed JS number, with the same
 * semantics as `Number(text)` for the spec's number grammar.
 */
export type LiteralNumber = {
  readonly kind: 'literal-number'
  readonly value: number
  readonly span: SourceSpan
}

/**
 * String literal. The `value` is the decoded string, with all
 * spec-allowed escapes resolved.
 */
export type LiteralString = {
  readonly kind: 'literal-string'
  readonly value: string
  readonly span: SourceSpan
}

/**
 * Boolean true literal.
 */
export type LiteralTrue = {
  readonly kind: 'literal-true'
  readonly span: SourceSpan
}

/**
 * Boolean false literal.
 */
export type LiteralFalse = {
  readonly kind: 'literal-false'
  readonly span: SourceSpan
}

/**
 * Null literal.
 */
export type LiteralNull = {
  readonly kind: 'literal-null'
  readonly span: SourceSpan
}

/**
 * Call to a registered function extension. The `name` is the function
 * name as written in the source. The `args` list is in source order.
 * Well-typedness, including arity and argument types, is verified at
 * parse time once the registry has resolved.
 */
export type FunctionExpr = {
  readonly kind: 'function-expr'
  readonly name: string
  readonly args: readonly FunctionArgument[]
  readonly span: SourceSpan
}

/**
 * One argument of a function call. The argument's static type must
 * match the corresponding entry in the registered function's
 * `argTypes`, otherwise the parser raises a `wrong-arg-type` error.
 */
export type FunctionArgument = Literal | FilterQuery | LogicalOrExpr | FunctionExpr
