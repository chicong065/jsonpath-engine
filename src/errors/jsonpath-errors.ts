/**
 * Reason code attached to every `JsonPathSyntaxError`. Useful for
 * programmatic handling of specific parse failure shapes.
 */
export type JsonPathSyntaxErrorCode =
  | 'unexpected-character'
  | 'unterminated-string'
  | 'invalid-escape'
  | 'invalid-number'
  | 'invalid-utf16'
  | 'leading-zero'
  | 'fractional-int'
  | 'leading-plus'
  | 'expected-segment'
  | 'expected-selector'
  | 'expected-comma-or-bracket'
  | 'expected-paren-close'
  | 'empty-bracketed-selection'
  | 'empty-filter'
  | 'trailing-input'

/**
 * Reason code attached to every `JsonPathTypeError`. Useful for
 * programmatic handling of specific well-typedness failures.
 */
export type JsonPathTypeErrorCode =
  | 'unknown-function'
  | 'wrong-arg-count'
  | 'wrong-arg-type'
  | 'wrong-result-type'
  | 'non-singular-comparable'
  | 'value-type-as-logical'

/**
 * Reason code attached to every `JsonPathFunctionError`. Distinguishes
 * the reasons a function-extension cannot be registered.
 */
export type JsonPathFunctionErrorCode =
  | 'already-registered'
  | 'reserved-function-name'
  | 'invalid-function-name'
  | 'invalid-extension-shape'

type SyntaxErrorOpts = {
  readonly query: string
  readonly start: number
  readonly end: number
  readonly code: JsonPathSyntaxErrorCode
}

/**
 * Thrown when a JSONPath query string fails to parse. Extends the
 * built-in `SyntaxError` so callers can use `instanceof SyntaxError`
 * for generic parse-error handling. Carries the original `query`, the
 * offending span, and a `code` for programmatic dispatch.
 */
export class JsonPathSyntaxError extends SyntaxError {
  readonly query: string
  readonly start: number
  readonly end: number
  readonly code: JsonPathSyntaxErrorCode

  constructor(message: string, opts: SyntaxErrorOpts) {
    super(message)
    this.name = 'JsonPathSyntaxError'
    this.query = opts.query
    this.start = opts.start
    this.end = opts.end
    this.code = opts.code
  }
}

type TypeErrorOpts = {
  readonly query: string
  readonly start: number
  readonly end: number
  readonly code: JsonPathTypeErrorCode
}

/**
 * Thrown when a query parses but violates a well-typedness rule from
 * RFC 9535 section 2.4. Extends the built-in `TypeError`.
 */
export class JsonPathTypeError extends TypeError {
  readonly query: string
  readonly start: number
  readonly end: number
  readonly code: JsonPathTypeErrorCode

  constructor(message: string, opts: TypeErrorOpts) {
    super(message)
    this.name = 'JsonPathTypeError'
    this.query = opts.query
    this.start = opts.start
    this.end = opts.end
    this.code = opts.code
  }
}

type FunctionErrorOpts = {
  readonly functionName: string
  readonly code: JsonPathFunctionErrorCode
  readonly cause?: unknown
}

/**
 * Thrown by the function-extension registry helpers when a registration
 * cannot be accepted. Carries the offending name and a reason code.
 * Supports the standard `Error.cause` chain for wrapping inner errors.
 */
export class JsonPathFunctionError extends Error {
  readonly functionName: string
  readonly code: JsonPathFunctionErrorCode

  constructor(message: string, opts: FunctionErrorOpts) {
    super(message, opts.cause !== undefined ? { cause: opts.cause } : undefined)
    this.name = 'JsonPathFunctionError'
    this.functionName = opts.functionName
    this.code = opts.code
  }
}

/**
 * Render a JSONPath error into a multi-line display with a caret
 * pointing at the offending span in the original query string. Useful
 * in CLIs, REPLs, and logs.
 *
 * @example
 * ```ts
 * try { compile("$.foo[?(@.age >") }
 * catch (e) {
 *   if (e instanceof JsonPathSyntaxError) console.log(formatJsonPathError(e))
 * }
 * ```
 */
export function formatJsonPathError(error: JsonPathSyntaxError | JsonPathTypeError): string {
  const header = `${error.name} [${error.code}]: ${error.message}`
  const lineLabel = '  1 | '
  const queryLine = `${lineLabel}${error.query}`
  const caretLength = Math.max(1, error.end - error.start)
  const carets = '^'.repeat(caretLength)
  const caretLine = `    | ${' '.repeat(error.start)}${carets}`
  return `${header}\n${queryLine}\n${caretLine}`
}
