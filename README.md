<h1 align="center">                                        
  <picture>                                                                                       
    <source srcset="https://raw.githubusercontent.com/chicong065/jsonpath-engine/main/assets/banner-dark.svg" media="(prefers-color-scheme: dark)">
    <source srcset="https://raw.githubusercontent.com/chicong065/jsonpath-engine/main/assets/banner-light.svg" media="(prefers-color-scheme: light)">
    <img alt="jsonpath-engine banner" src="https://raw.githubusercontent.com/chicong065/jsonpath-engine/main/assets/banner-dark.svg" height="100">                         
  </picture>                                              
</h1>
<h3 align="center">TypeScript-first, RFC 9535-compliant JSONPath query engine.</h3>
<br/>

JSONPath is a small query language for JSON, in the same spirit as XPath for XML or CSS selectors for the DOM. `jsonpath-engine` implements [RFC 9535 (Query Expressions for JSON)](https://www.rfc-editor.org/rfc/rfc9535), the IETF standard that defines JSONPath's syntax, semantics, and well-typedness rules.

## Installation

```sh
npm install jsonpath-engine
# or
pnpm add jsonpath-engine
# or
yarn add jsonpath-engine
```

## Basic usage

```ts
import { query, paths, nodes, first, exists } from 'jsonpath-engine'

const document = {
  store: {
    book: [
      { category: 'reference', author: 'Nigel Rees', title: 'Sayings of the Century', price: 8.95 },
      { category: 'fiction', author: 'Evelyn Waugh', title: 'Sword of Honour', price: 12.99 },
      { category: 'fiction', author: 'Herman Melville', title: 'Moby Dick', price: 8.99 },
    ],
    bicycle: { color: 'red', price: 19.95 },
  },
}

query(document, '$.store.book[*].title')
// ["Sayings of the Century", "Sword of Honour", "Moby Dick"]

query(document, '$.store.book[?@.price < 10].title')
// ["Sayings of the Century", "Moby Dick"]

paths(document, '$..price')
// ["$['store']['book'][0]['price']", "$['store']['book'][1]['price']", ...]

nodes(document, '$.store.book[0]')
// [{ value: { category: "reference", ... }, path: "$['store']['book'][0]" }]

first(document, '$.store.book[0].title')
// "Sayings of the Century"

exists(document, "$.store.book[?@.author == 'Nigel Rees']")
// true
```

## Compile once, run many

`compile` parses a query and runs the well-typedness check up front, so syntax and type errors raise at compile time rather than every evaluation. The result exposes the same five operations as the one-shot helpers and can be reused across documents.

```ts
import { compile } from 'jsonpath-engine'

const cheapBookTitles = compile('$.store.book[?@.price < 10].title')

for (const document of largeStream) {
  console.log(cheapBookTitles.query(document))
}
```

`cheapBookTitles.source` returns the original query string for logging.

## Custom functions

The standard functions are pre-registered. Define your own with `defineFunction`, and the parameter and return types are inferred from the declared `argTypes` and `resultType`.

```ts
import { defineFunction, registerFunction, LogicalTrue, LogicalFalse, query } from 'jsonpath-engine'

const startsWith = defineFunction({
  argTypes: ['ValueType', 'ValueType'] as const,
  resultType: 'LogicalType',
  evaluate(subject, prefix) {
    // subject and prefix are typed as ValueType, no manual narrowing needed
    if (typeof subject !== 'string' || typeof prefix !== 'string') {
      return LogicalFalse
    }
    return subject.startsWith(prefix) ? LogicalTrue : LogicalFalse
  },
})

registerFunction('starts_with', startsWith)

query(users, "$[?starts_with(@.name, 'A')]")
```

Function names follow the RFC 9535 ABNF: a lowercase letter followed by lowercase letters, digits, and underscores. Standard names (`length`, `count`, `value`, `match`, `search`) are reserved.

## JSONPath syntax

| Construct             | Syntax                   | Example                              |
| --------------------- | ------------------------ | ------------------------------------ |
| Root identifier       | `$`                      | `$` returns the whole document       |
| Member-name shorthand | `.name`                  | `$.store.book`                       |
| Bracketed member name | `['name']` or `["name"]` | `$['store']['book']`                 |
| Wildcard              | `*` or `.*`              | `$.store.book[*]`                    |
| Index selector        | `[N]`                    | `$.store.book[0]`                    |
| Negative index        | `[-N]`                   | `$.store.book[-1]` (last)            |
| Slice selector        | `[start:end:step]`       | `$.store.book[0:2]`, `$..book[::-1]` |
| Filter selector       | `[?expr]`                | `$.store.book[?@.price < 10]`        |
| Descendant segment    | `..`                     | `$..price`, `$..book[?@.isbn]`       |
| Multiple selectors    | `[a, b, c]`              | `$['store']['book'][0, 2]`           |
| Current node          | `@`                      | `[?@.price < 10]` inside a filter    |

Filter expression operators by precedence, highest first: comparison (`< <= > >= == !=`), logical not (`!`), logical and (`&&`), logical or (`||`). Parentheses force grouping.

The five standard functions, per RFC 9535 sections 2.4.4 through 2.4.8:

| Function                 | Signature                             | Notes                                                                                                       |
| ------------------------ | ------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `length(value)`          | `ValueType -> ValueType`              | Unicode code-point count for strings, length for arrays, key count for objects. `Nothing` for other inputs. |
| `count(nodes)`           | `NodesType -> ValueType`              | Size of a nodelist.                                                                                         |
| `value(nodes)`           | `NodesType -> ValueType`              | The value of a singleton nodelist, or `Nothing`.                                                            |
| `match(value, pattern)`  | `ValueType, ValueType -> LogicalType` | Full-string i-regexp match per RFC 9485.                                                                    |
| `search(value, pattern)` | `ValueType, ValueType -> LogicalType` | Substring i-regexp match per RFC 9485.                                                                      |

## Errors

Three error classes, each extending the native parent so existing `instanceof SyntaxError` or `instanceof TypeError` checks keep working.

```ts
class JsonPathSyntaxError extends SyntaxError {
  readonly query: string
  readonly start: number
  readonly end: number
  readonly code: JsonPathSyntaxErrorCode
}

class JsonPathTypeError extends TypeError {
  readonly query: string
  readonly start: number
  readonly end: number
  readonly code: JsonPathTypeErrorCode
}

class JsonPathFunctionError extends Error {
  readonly functionName: string
  readonly code: JsonPathFunctionErrorCode
}
```

Each error has a stable string `code` for programmatic dispatch. `formatJsonPathError` renders a multi-line caret view of the offending span.

```ts
try {
  compile('$.foo[?(')
} catch (caught) {
  if (caught instanceof JsonPathSyntaxError) {
    console.error(formatJsonPathError(caught))
    // JsonPathSyntaxError [empty-filter]: ...
    //   1 | $.foo[?(
    //     |        ^
  }
}
```

## API

### Query helpers

```ts
function query(json: JsonValue, path: string): JsonValue[]
function paths(json: JsonValue, path: string): NormalizedPath[]
function nodes(json: JsonValue, path: string): JsonPathNode[]
function first(json: JsonValue, path: string): JsonValue | undefined
function exists(json: JsonValue, path: string): boolean

function compile(path: string): CompiledJsonPath
```

```ts
type CompiledJsonPath = {
  readonly source: string
  query(json: JsonValue): JsonValue[]
  paths(json: JsonValue): NormalizedPath[]
  nodes(json: JsonValue): JsonPathNode[]
  first(json: JsonValue): JsonValue | undefined
  exists(json: JsonValue): boolean
}

type JsonPathNode = {
  readonly value: JsonValue
  readonly path: NormalizedPath
}

type Nodelist = readonly JsonPathNode[]
type NormalizedPath = string
```

### Function registry

```ts
function defineFunction<Args, Result>(extension: {
  argTypes: Args
  resultType: Result
  evaluate(...args): RuntimeOf<Result>
}): JsonPathFunctionExtension

function registerFunction(name: string, extension: JsonPathFunctionExtension): void
function unregisterFunction(name: string): boolean
function listFunctions(): readonly string[]
```

### Runtime type system

The runtime types from RFC 9535 section 2.4.1, plus type guards and the `nodelistToValue` conversion from section 2.4.3.

```ts
const Nothing: unique symbol
const LogicalTrue: unique symbol
const LogicalFalse: unique symbol

function isNothing(value: JsonPathFunctionArg): boolean
function isLogicalTrue(value: JsonPathFunctionArg): boolean
function isLogicalFalse(value: JsonPathFunctionArg): boolean
function isNodesType(value: JsonPathFunctionArg): boolean
function nodelistToValue(nodes: NodesType): ValueType
```

## License

[MIT License](./LICENSE) © 2026-present [Cong Nguyen](https://github.com/chicong065)
