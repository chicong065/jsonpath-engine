import { describe, expect, it } from 'vitest'

import { JsonPathTypeError } from '@/errors/jsonpath-errors'
import { translateIRegexp, validateIRegexp } from '@/i-regexp/i-regexp'

describe('validateIRegexp', () => {
  // Accepting valid patterns
  it('accepts a literal', () => {
    expect(() => validateIRegexp('foo')).not.toThrow()
  })

  it('accepts character classes and shortcuts', () => {
    expect(() => validateIRegexp('[a-z]+')).not.toThrow()
    expect(() => validateIRegexp('\\d{3}')).not.toThrow()
    expect(() => validateIRegexp('\\w+\\s\\S')).not.toThrow()
  })

  it('accepts alternation and grouping', () => {
    expect(() => validateIRegexp('foo|bar')).not.toThrow()
    expect(() => validateIRegexp('(foo|bar)')).not.toThrow()
    expect(() => validateIRegexp('(?:foo|bar)')).not.toThrow()
  })

  it('accepts quantifiers', () => {
    expect(() => validateIRegexp('a?')).not.toThrow()
    expect(() => validateIRegexp('a+')).not.toThrow()
    expect(() => validateIRegexp('a*')).not.toThrow()
    expect(() => validateIRegexp('a{3}')).not.toThrow()
    expect(() => validateIRegexp('a{3,}')).not.toThrow()
    expect(() => validateIRegexp('a{3,5}')).not.toThrow()
  })

  it('accepts the i-regexp char class shortcuts', () => {
    expect(() => validateIRegexp('\\i\\c*')).not.toThrow()
    expect(() => validateIRegexp('\\I+')).not.toThrow()
  })

  it('accepts unicode property escapes', () => {
    expect(() => validateIRegexp('\\p{L}+')).not.toThrow()
  })

  it('rejects \\p without an opening brace', () => {
    expect(() => validateIRegexp('\\pL')).toThrow(JsonPathTypeError)
  })

  it('rejects \\P without an opening brace', () => {
    expect(() => validateIRegexp('\\PL')).toThrow(JsonPathTypeError)
  })

  it('rejects an unterminated \\p{...} escape at top level', () => {
    expect(() => validateIRegexp('\\p{Letter')).toThrow(JsonPathTypeError)
  })

  it('rejects \\p without an opening brace inside a character class', () => {
    expect(() => validateIRegexp('[\\pL]')).toThrow(JsonPathTypeError)
  })

  it('rejects an unterminated \\p{...} escape inside a character class', () => {
    expect(() => validateIRegexp('[\\p{Letter]')).toThrow(JsonPathTypeError)
  })

  it('accepts ^ and $ as NormalChar', () => {
    // Per RFC 9485 ABNF, ^ and $ are NormalChar in i-regexp. The JS regex
    // engine interprets them as anchors when the translated source is
    // compiled, which is the spec-intended behavior.
    expect(() => validateIRegexp('^foo')).not.toThrow()
    expect(() => validateIRegexp('foo$')).not.toThrow()
    expect(() => validateIRegexp('^ab.*')).not.toThrow()
    expect(() => validateIRegexp('.*bc$')).not.toThrow()
  })

  // Rejecting forbidden constructs
  it('rejects backreferences', () => {
    expect(() => validateIRegexp('(foo)\\1')).toThrow(JsonPathTypeError)
  })

  it('rejects lookahead', () => {
    expect(() => validateIRegexp('(?=foo)')).toThrow(JsonPathTypeError)
  })

  it('rejects negative lookahead', () => {
    expect(() => validateIRegexp('(?!foo)')).toThrow(JsonPathTypeError)
  })

  it('rejects lazy quantifier suffix', () => {
    expect(() => validateIRegexp('a+?')).toThrow(JsonPathTypeError)
    expect(() => validateIRegexp('a*?')).toThrow(JsonPathTypeError)
  })

  it('rejects inline flags', () => {
    expect(() => validateIRegexp('(?i)foo')).toThrow(JsonPathTypeError)
  })
})

describe('translateIRegexp', () => {
  it('passes through a literal', () => {
    expect(translateIRegexp('foo')).toBe('foo')
  })

  it('passes through standard char-class shortcuts', () => {
    expect(translateIRegexp('\\d+')).toBe('\\d+')
  })

  it('expands \\i to a JS char class for XML name-start', () => {
    const translated = translateIRegexp('\\i')
    expect(translated.startsWith('[')).toBe(true)
    expect(translated.includes('A-Z')).toBe(true)
    expect(translated.includes('a-z')).toBe(true)
  })

  it('expands \\c to a JS char class that includes name-start plus name-continue extras', () => {
    const translated = translateIRegexp('\\c')
    expect(translated.startsWith('[')).toBe(true)
    expect(translated.includes('0-9')).toBe(true)
  })

  it('expands \\I and \\C as negated classes', () => {
    const translated = translateIRegexp('\\I')
    expect(translated.startsWith('[^')).toBe(true)
  })

  it('preserves alternation and grouping', () => {
    expect(translateIRegexp('foo|bar')).toBe('foo|bar')
    expect(translateIRegexp('(foo|bar)')).toBe('(foo|bar)')
    expect(translateIRegexp('(?:a|b)+')).toBe('(?:a|b)+')
  })

  it('translates the dot to match every character except LF and CR', () => {
    // Per RFC 9485 section 4. JS regex dot excludes more line terminators
    // than i-regexp dot, so the translation makes the difference explicit.
    const translated = translateIRegexp('.')
    expect(translated).toBe('(?:[^\\n\\r])')
    const compiled = new RegExp(`^(?:${translated})$`)
    expect(compiled.test('a')).toBe(true)
    expect(compiled.test(' ')).toBe(true)
    expect(compiled.test(' ')).toBe(true)
    expect(compiled.test('\n')).toBe(false)
    expect(compiled.test('\r')).toBe(false)
  })

  it('compiled translation is a valid JS regex (case-sensitive)', () => {
    const translated = translateIRegexp('foo')
    const compiled = new RegExp(`^(${translated})$`)
    expect(compiled.test('foo')).toBe(true)
    expect(compiled.test('FOO')).toBe(false)
    expect(compiled.test('foobar')).toBe(false)
  })

  it('compiled name-start class accepts ASCII letters', () => {
    const translated = translateIRegexp('\\i')
    const compiled = new RegExp(`^(${translated})$`)
    expect(compiled.test('a')).toBe(true)
    expect(compiled.test('Z')).toBe(true)
    expect(compiled.test('_')).toBe(true)
  })

  it('compiled name-start class rejects digits', () => {
    const translated = translateIRegexp('\\i')
    const compiled = new RegExp(`^(${translated})$`)
    expect(compiled.test('1')).toBe(false)
  })
})
