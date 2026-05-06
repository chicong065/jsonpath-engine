import { describe, expect, it } from 'vitest'

import { evaluateJsonpathQuery } from '@/evaluator/evaluate-jsonpath-query'
import { parseJsonpathQuery } from '@/parser/parse-jsonpath-query'
import type { JsonValue } from '@/types/public-types'

// Use the real parser to produce ASTs for integration-style tests.

describe('evaluateJsonpathQuery - root identity', () => {
  it('$ returns the root document as a single node', () => {
    const query = parseJsonpathQuery('$')
    const data = { a: 1 }
    const result = evaluateJsonpathQuery(query, data)
    expect(result).toHaveLength(1)
    expect(result[0]!.value).toEqual({ a: 1 })
    expect(result[0]!.path).toBe('$')
  })

  it('$ against an array returns the whole array', () => {
    const query = parseJsonpathQuery('$')
    const data = [1, 2, 3]
    const result = evaluateJsonpathQuery(query, data)
    expect(result).toHaveLength(1)
    expect(result[0]!.value).toEqual([1, 2, 3])
  })
})

describe('evaluateJsonpathQuery - simple key access', () => {
  it('$.foo returns the value at key foo', () => {
    const query = parseJsonpathQuery('$.foo')
    const data = { foo: 42, bar: 99 }
    const result = evaluateJsonpathQuery(query, data)
    expect(result).toHaveLength(1)
    expect(result[0]!.value).toBe(42)
    expect(result[0]!.path).toBe("$['foo']")
  })

  it('$.missing returns empty when key is absent', () => {
    const query = parseJsonpathQuery('$.missing')
    const data = { foo: 1 }
    const result = evaluateJsonpathQuery(query, data)
    expect(result).toHaveLength(0)
  })

  it('$.a.b chains two name selectors', () => {
    const query = parseJsonpathQuery('$.a.b')
    const data = { a: { b: 7 } }
    const result = evaluateJsonpathQuery(query, data)
    expect(result).toHaveLength(1)
    expect(result[0]!.value).toBe(7)
    expect(result[0]!.path).toBe("$['a']['b']")
  })
})

describe('evaluateJsonpathQuery - array index access', () => {
  it('$[0] returns the first element', () => {
    const query = parseJsonpathQuery('$[0]')
    const data = [10, 20, 30]
    const result = evaluateJsonpathQuery(query, data)
    expect(result).toHaveLength(1)
    expect(result[0]!.value).toBe(10)
  })

  it('$[-1] returns the last element', () => {
    const query = parseJsonpathQuery('$[-1]')
    const data = [10, 20, 30]
    const result = evaluateJsonpathQuery(query, data)
    expect(result).toHaveLength(1)
    expect(result[0]!.value).toBe(30)
  })
})

describe('evaluateJsonpathQuery - wildcard', () => {
  it('$.* returns all values of an object', () => {
    const query = parseJsonpathQuery('$.*')
    const data = { a: 1, b: 2, c: 3 }
    const result = evaluateJsonpathQuery(query, data)
    expect(result).toHaveLength(3)
    expect(result.map((n) => n.value)).toEqual([1, 2, 3])
  })

  it('$[*] returns all elements of an array', () => {
    const query = parseJsonpathQuery('$[*]')
    const data = [10, 20, 30]
    const result = evaluateJsonpathQuery(query, data)
    expect(result).toHaveLength(3)
    expect(result.map((n) => n.value)).toEqual([10, 20, 30])
  })
})

describe('evaluateJsonpathQuery - standard store fixture', () => {
  const store = {
    store: {
      book: [
        { title: 'Moby Dick', price: 8.99, author: 'Melville' },
        { title: 'The Great Gatsby', price: 12.99, author: 'Fitzgerald' },
        { title: '1984', price: 6.99, author: 'Orwell' },
      ],
      bicycle: { color: 'red', price: 19.95 },
    },
  } satisfies JsonValue

  it('$.store.book[*].title returns all book titles', () => {
    const query = parseJsonpathQuery('$.store.book[*].title')
    const result = evaluateJsonpathQuery(query, store)
    expect(result).toHaveLength(3)
    expect(result.map((n) => n.value)).toEqual(['Moby Dick', 'The Great Gatsby', '1984'])
  })

  it('$.store.book[0].title returns the first book title', () => {
    const query = parseJsonpathQuery('$.store.book[0].title')
    const result = evaluateJsonpathQuery(query, store)
    expect(result).toHaveLength(1)
    expect(result[0]!.value).toBe('Moby Dick')
  })
})

describe('evaluateJsonpathQuery - filter selector', () => {
  it('$[?@.price < 10] returns books cheaper than 10', () => {
    const data = [
      { title: 'Cheap Book', price: 8.99 },
      { title: 'Expensive Book', price: 12.99 },
      { title: 'Free Book', price: 0 },
    ] satisfies JsonValue
    const query = parseJsonpathQuery('$[?@.price < 10]')
    const result = evaluateJsonpathQuery(query, data)
    expect(result).toHaveLength(2)
    expect((result[0]!.value as Record<string, JsonValue>)['title']).toBe('Cheap Book')
    expect((result[1]!.value as Record<string, JsonValue>)['title']).toBe('Free Book')
  })

  it('$.store.book[?@.price < 10] filters books by price', () => {
    const store = {
      store: {
        book: [
          { title: 'Cheap', price: 8.99 },
          { title: 'Pricey', price: 15.99 },
          { title: 'Free', price: 0 },
        ],
      },
    } satisfies JsonValue
    const query = parseJsonpathQuery('$.store.book[?@.price < 10]')
    const result = evaluateJsonpathQuery(query, store)
    expect(result).toHaveLength(2)
    expect((result[0]!.value as Record<string, JsonValue>)['title']).toBe('Cheap')
    expect((result[1]!.value as Record<string, JsonValue>)['title']).toBe('Free')
  })
})

describe('evaluateJsonpathQuery - descendant', () => {
  it('$..*  descends through the whole tree', () => {
    const data = { a: { b: 1 }, c: 2 } satisfies JsonValue
    const query = parseJsonpathQuery('$..*')
    const result = evaluateJsonpathQuery(query, data)
    // Wildcard at root: a-obj and c=2
    // Wildcard at a-obj: b=1
    // Wildcard at b=1 (primitive): empty
    // Wildcard at c=2 (primitive): empty
    expect(result).toHaveLength(3)
    const values = result.map((n) => n.value)
    expect(values).toContain(2)
    expect(values).toContain(1)
  })

  it("$..title extracts all 'title' keys at any depth", () => {
    const store = {
      store: {
        book: [{ title: 'Book A' }, { title: 'Book B' }],
      },
    } satisfies JsonValue
    const query = parseJsonpathQuery('$..title')
    const result = evaluateJsonpathQuery(query, store)
    expect(result).toHaveLength(2)
    expect(result.map((n) => n.value)).toEqual(['Book A', 'Book B'])
  })
})

describe('evaluateJsonpathQuery - function in filter (length)', () => {
  it('$[?length(@.s) > 3] filters objects with string length > 3', () => {
    const data = [{ s: 'ab' }, { s: 'hello' }, { s: 'xyz' }, { s: 'toolong' }] satisfies JsonValue
    const query = parseJsonpathQuery('$[?length(@.s) > 3]')
    const result = evaluateJsonpathQuery(query, data)
    expect(result).toHaveLength(2)
    expect((result[0]!.value as Record<string, JsonValue>)['s']).toBe('hello')
    expect((result[1]!.value as Record<string, JsonValue>)['s']).toBe('toolong')
  })
})
