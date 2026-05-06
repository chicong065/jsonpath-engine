import { expectTypeOf } from 'expect-type'
import { describe, it } from 'vitest'

import type {
  SourceSpan,
  JsonpathQuery,
  ChildSegment,
  DescendantSegment,
  Segment,
  NameSelector,
  IndexSelector,
  WildcardSelector,
  SliceSelector,
  FilterSelector,
  Selector,
  LogicalOrExpr,
  LogicalAndExpr,
  ParenExpr,
  ComparisonExpr,
  ComparisonOperator,
  TestExpr,
  BasicExpr,
  FilterQuery,
  SingularQuery,
  SingularQuerySegment,
  Comparable,
  Literal,
  LiteralNumber,
  LiteralString,
  LiteralTrue,
  LiteralFalse,
  LiteralNull,
  FunctionExpr,
  FunctionArgument,
} from '@/ast/ast-nodes'

describe('ast-nodes', () => {
  it('SourceSpan is a start and end pair', () => {
    expectTypeOf<SourceSpan>().toEqualTypeOf<{
      readonly start: number
      readonly end: number
    }>()
  })

  it('JsonpathQuery has the right kind and segments', () => {
    expectTypeOf<JsonpathQuery['kind']>().toEqualTypeOf<'jsonpath-query'>()
    expectTypeOf<JsonpathQuery['segments']>().toEqualTypeOf<readonly Segment[]>()
  })

  it('Segment is child or descendant', () => {
    expectTypeOf<Segment>().toEqualTypeOf<ChildSegment | DescendantSegment>()
  })

  it('Selector is a discriminated union of five kinds', () => {
    expectTypeOf<Selector>().toEqualTypeOf<
      NameSelector | IndexSelector | WildcardSelector | SliceSelector | FilterSelector
    >()
  })

  it('ComparisonOperator is the six spec-defined operators', () => {
    expectTypeOf<ComparisonOperator>().toEqualTypeOf<'==' | '!=' | '<' | '>' | '<=' | '>='>()
  })

  it('Literal is the five literal kinds', () => {
    expectTypeOf<Literal>().toEqualTypeOf<LiteralNumber | LiteralString | LiteralTrue | LiteralFalse | LiteralNull>()
  })

  it('Comparable is literal, singular-query, or function-expr', () => {
    expectTypeOf<Comparable>().toEqualTypeOf<Literal | SingularQuery | FunctionExpr>()
  })

  it('FunctionArgument is literal, filter-query, logical-or-expr, or function-expr', () => {
    expectTypeOf<FunctionArgument>().toEqualTypeOf<Literal | FilterQuery | LogicalOrExpr | FunctionExpr>()
  })

  it('LogicalAndExpr operands are BasicExpr', () => {
    expectTypeOf<LogicalAndExpr['operands']>().toEqualTypeOf<readonly BasicExpr[]>()
  })

  it('BasicExpr is paren, comparison, or test', () => {
    expectTypeOf<BasicExpr>().toEqualTypeOf<ParenExpr | ComparisonExpr | TestExpr>()
  })

  it('SingularQuerySegment is a name or index segment only', () => {
    type Expected =
      | { readonly kind: 'singular-name-segment'; readonly name: string; readonly span: SourceSpan }
      | {
          readonly kind: 'singular-index-segment'
          readonly index: number
          readonly span: SourceSpan
        }
    expectTypeOf<SingularQuerySegment>().toEqualTypeOf<Expected>()
  })
})
