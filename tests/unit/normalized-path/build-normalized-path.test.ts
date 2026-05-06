import { describe, expect, it } from 'vitest'

import { appendIndex, appendName, rootPath } from '@/normalized-path/build-normalized-path'

describe('build-normalized-path', () => {
  describe('rootPath', () => {
    it('is the dollar sign', () => {
      expect(rootPath).toBe('$')
    })
  })

  describe('appendName', () => {
    it('appends a plain name to the root path', () => {
      expect(appendName('$', 'store')).toBe("$['store']")
    })

    it('appends a second name segment to an existing path', () => {
      expect(appendName("$['store']", 'book')).toBe("$['store']['book']")
    })

    it('escapes an embedded single quote', () => {
      expect(appendName('$', "isn't")).toBe("$['isn\\'t']")
    })

    it('escapes an embedded backslash', () => {
      expect(appendName('$', 'back\\slash')).toBe("$['back\\\\slash']")
    })

    it('handles an empty name', () => {
      expect(appendName('$', '')).toBe("$['']")
    })

    it('escapes a line-feed character as \\n', () => {
      expect(appendName('$', '\n')).toBe("$['\\n']")
    })

    it('escapes other control characters as \\uXXXX', () => {
      expect(appendName('$', '')).toBe("$['\\u0001']")
    })

    it('escapes a tab character as \\t', () => {
      expect(appendName('$', '\t')).toBe("$['\\t']")
    })

    it('escapes a carriage return as \\r', () => {
      expect(appendName('$', '\r')).toBe("$['\\r']")
    })

    it('escapes a backspace as \\b', () => {
      expect(appendName('$', '\b')).toBe("$['\\b']")
    })

    it('escapes a form feed as \\f', () => {
      expect(appendName('$', '\f')).toBe("$['\\f']")
    })

    it('escapes a surrogate half as \\uXXXX', () => {
      const surrogate = String.fromCharCode(0xd800)
      expect(appendName('$', surrogate)).toBe("$['\\ud800']")
    })

    it('leaves ordinary characters unchanged', () => {
      expect(appendName('$', 'hello world 123')).toBe("$['hello world 123']")
    })
  })

  describe('appendIndex', () => {
    it('appends index 0 after a name segment', () => {
      expect(appendIndex("$['book']", 0)).toBe("$['book'][0]")
    })

    it('appends a multi-digit index', () => {
      expect(appendIndex("$['arr']", 12)).toBe("$['arr'][12]")
    })
  })
})
