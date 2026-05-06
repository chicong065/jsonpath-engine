import { lookupFunction } from '@/api/function-registry'
import type {
  BasicExpr,
  Comparable,
  FilterQuery,
  FunctionArgument,
  FunctionExpr,
  JsonpathQuery,
  LogicalAndExpr,
  LogicalOrExpr,
  Segment,
  Selector,
  TestExpr,
} from '@/ast/ast-nodes'
import { JsonPathTypeError } from '@/errors/jsonpath-errors'

type FunctionDef = {
  readonly argTypes: ReadonlyArray<'ValueType' | 'LogicalType' | 'NodesType'>
  readonly resultType: 'ValueType' | 'LogicalType' | 'NodesType'
}

/**
 * Walk a parsed `JsonpathQuery` AST and enforce RFC 9535 section 2.4
 * well-typedness rules. Throws `JsonPathTypeError` on any violation.
 *
 * Codes thrown:
 * - `unknown-function`: function name not in the standard registry.
 * - `wrong-arg-count`: actual argument count differs from registered arity.
 * - `wrong-arg-type`: argument's static type is incompatible with the parameter type.
 * - `wrong-result-type`: function result used in a position that rejects its type.
 * - `value-type-as-logical`: function returning `ValueType` used as a bare logical test.
 *
 * @param query - the parsed AST node
 * @param sourceQuery - the original query string, for error reporting
 */
export function runWellTypedness(query: JsonpathQuery, sourceQuery: string): void {
  for (const segment of query.segments) {
    checkSegment(segment, sourceQuery)
  }
}

function checkSegment(segment: Segment, sourceQuery: string): void {
  for (const selector of segment.selectors) {
    checkSelector(selector, sourceQuery)
  }
}

function checkSelector(selector: Selector, sourceQuery: string): void {
  if (selector.kind === 'filter-selector') {
    checkLogicalOrExpr(selector.expr, sourceQuery)
  }
}

function checkLogicalOrExpr(expr: LogicalOrExpr, sourceQuery: string): void {
  for (const and of expr.operands) {
    checkLogicalAndExpr(and, sourceQuery)
  }
}

function checkLogicalAndExpr(expr: LogicalAndExpr, sourceQuery: string): void {
  for (const basic of expr.operands) {
    checkBasicExpr(basic, sourceQuery)
  }
}

function checkBasicExpr(expr: BasicExpr, sourceQuery: string): void {
  if (expr.kind === 'paren-expr') {
    checkLogicalOrExpr(expr.inner, sourceQuery)
    return
  }

  if (expr.kind === 'comparison-expr') {
    checkComparable(expr.left, sourceQuery)
    checkComparable(expr.right, sourceQuery)
    return
  }

  if (expr.kind === 'test-expr') {
    checkTestExpr(expr, sourceQuery)
    return
  }
}

function checkTestExpr(expr: TestExpr, sourceQuery: string): void {
  const test = expr.test

  if (test.kind === 'filter-query') {
    // A filter-query as test-expr is always well-typed (existence test).
    // Recursively check any nested filter selectors inside the query segments.
    for (const segment of test.segments) {
      checkSegment(segment, sourceQuery)
    }
    return
  }

  if (test.kind === 'function-expr') {
    // Check the function itself (arity, arg types, etc.)
    const resultType = checkFunctionExpr(test, sourceQuery)

    // A function used as a bare logical test must produce LogicalType or NodesType.
    // NodesType in a logical context: LogicalTrue if non-empty (RFC 9535 section 2.4.3).
    // ValueType functions cannot be used as a logical test.
    if (resultType === 'ValueType') {
      throw new JsonPathTypeError(`function '${test.name}' returns ValueType and cannot be used as a logical test`, {
        query: sourceQuery,
        start: test.span.start,
        end: test.span.end,
        code: 'value-type-as-logical',
      })
    }
    return
  }
}

function checkComparable(comparable: Comparable, sourceQuery: string): void {
  if (comparable.kind === 'function-expr') {
    const resultType = checkFunctionExpr(comparable, sourceQuery)
    // In a comparable position, ValueType is required.
    // A function returning NodesType or LogicalType is not acceptable as a comparable.
    if (resultType !== 'ValueType') {
      throw new JsonPathTypeError(
        `function '${comparable.name}' returns ${resultType} and cannot be used as a comparable value`,
        {
          query: sourceQuery,
          start: comparable.span.start,
          end: comparable.span.end,
          code: 'wrong-result-type',
        }
      )
    }
  }
  // Literals and SingularQuery are always ValueType - no check needed.
}

/**
 * Check a function-expr node. Returns the function's resultType on success,
 * throws on any violation. Recursively checks nested function-exprs in args.
 */
function checkFunctionExpr(functionExpr: FunctionExpr, sourceQuery: string): FunctionDef['resultType'] {
  const def = lookupFunction(functionExpr.name)
  if (def === undefined) {
    throw new JsonPathTypeError(`unknown function '${functionExpr.name}'`, {
      query: sourceQuery,
      start: functionExpr.span.start,
      end: functionExpr.span.end,
      code: 'unknown-function',
    })
  }

  if (functionExpr.args.length !== def.argTypes.length) {
    throw new JsonPathTypeError(
      `function '${functionExpr.name}' expects ${def.argTypes.length} argument(s) but got ${functionExpr.args.length}`,
      {
        query: sourceQuery,
        start: functionExpr.span.start,
        end: functionExpr.span.end,
        code: 'wrong-arg-count',
      }
    )
  }

  for (let argIndex = 0; argIndex < functionExpr.args.length; argIndex++) {
    const arg = functionExpr.args[argIndex]!
    const wantType = def.argTypes[argIndex]!
    checkFunctionArgument(arg, wantType, functionExpr, sourceQuery)
  }

  return def.resultType
}

function checkFunctionArgument(
  arg: FunctionArgument,
  wantType: 'ValueType' | 'LogicalType' | 'NodesType',
  parentFe: FunctionExpr,
  sourceQuery: string
): void {
  const argType = staticTypeOf(arg, sourceQuery)

  if (wantType === 'ValueType') {
    // ValueType slot accepts:
    // - Literal or SingularQuery (ValueType)
    // - FunctionExpr with ValueType result
    // - FunctionExpr with NodesType result (implicit value() conversion)
    // - FilterQuery that is singular (only name/index segments per RFC 9535 section 2.4.2)
    if (argType === 'ValueType') {
      return
    }
    if (arg.kind === 'function-expr' && argType === 'NodesType') {
      return
    }
    if (arg.kind === 'filter-query' && isFilterQuerySingular(arg)) {
      return
    }
    throw new JsonPathTypeError(`argument of '${parentFe.name}' has type ${argType} but parameter expects ValueType`, {
      query: sourceQuery,
      start: parentFe.span.start,
      end: parentFe.span.end,
      code: 'wrong-arg-type',
    })
  }

  if (wantType === 'LogicalType') {
    // LogicalType slot accepts:
    // - LogicalOrExpr (LogicalType)
    // - FilterQuery (existence test, logical)
    // - FunctionExpr with LogicalType result
    if (argType === 'LogicalType') {
      return
    }
    if (arg.kind === 'filter-query') {
      return
    }
    throw new JsonPathTypeError(
      `argument of '${parentFe.name}' has type ${argType} but parameter expects LogicalType`,
      {
        query: sourceQuery,
        start: parentFe.span.start,
        end: parentFe.span.end,
        code: 'wrong-arg-type',
      }
    )
  }

  if (wantType === 'NodesType') {
    // NodesType slot accepts:
    // - FilterQuery (NodesType)
    // - FunctionExpr with NodesType result
    if (arg.kind === 'filter-query') {
      return
    }
    if (arg.kind === 'function-expr' && argType === 'NodesType') {
      return
    }
    throw new JsonPathTypeError(`argument of '${parentFe.name}' has type ${argType} but parameter expects NodesType`, {
      query: sourceQuery,
      start: parentFe.span.start,
      end: parentFe.span.end,
      code: 'wrong-arg-type',
    })
  }
}

/**
 * Return the static type of a function argument per RFC 9535 section 2.4.
 * Note: `SingularQuery` is not a valid `FunctionArgument` shape (it lives
 * in `Comparable`). Filter-queries passed as arguments are always `FilterQuery`
 * AST nodes with `NodesType` unless they are singular (checked separately).
 */
function staticTypeOf(arg: FunctionArgument, sourceQuery: string): 'ValueType' | 'LogicalType' | 'NodesType' {
  switch (arg.kind) {
    case 'literal-number':
    case 'literal-string':
    case 'literal-true':
    case 'literal-false':
    case 'literal-null':
      return 'ValueType'

    case 'filter-query':
      return 'NodesType'

    case 'logical-or-expr':
      return 'LogicalType'

    case 'function-expr':
      // Recurse to check the nested function and get its result type.
      return checkFunctionExpr(arg, sourceQuery)
  }
}

/**
 * Returns true if the filter-query uses only name and index steps at every
 * segment. Such a query is singular and may be passed where ValueType is
 * expected (RFC 9535 section 2.4.2).
 */
function isFilterQuerySingular(filterQuery: FilterQuery): boolean {
  for (const segment of filterQuery.segments) {
    if (segment.kind !== 'child-segment') {
      return false
    }
    if (segment.selectors.length !== 1) {
      return false
    }
    const selector = segment.selectors[0]!
    if (selector.kind !== 'name-selector' && selector.kind !== 'index-selector') {
      return false
    }
  }
  return true
}
