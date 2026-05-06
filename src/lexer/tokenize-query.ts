import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'
import type { JsonPathSyntaxErrorCode } from '@/errors/jsonpath-errors'
import type { Token, TokenKind } from '@/lexer/token-types'

type SingleCharToken = { readonly kind: TokenKind; readonly text: string }

const SINGLE_CHAR_TOKENS: Readonly<Record<number, SingleCharToken>> = {
  0x24: { kind: 'root-identifier', text: '$' },
  0x40: { kind: 'current-node-identifier', text: '@' },
  0x5b: { kind: 'lbracket', text: '[' },
  0x5d: { kind: 'rbracket', text: ']' },
  0x28: { kind: 'lparen', text: '(' },
  0x29: { kind: 'rparen', text: ')' },
  0x2c: { kind: 'comma', text: ',' },
  0x3a: { kind: 'colon', text: ':' },
  0x2a: { kind: 'star', text: '*' },
  0x3f: { kind: 'question', text: '?' },
}

/**
 * Tokenize a JSONPath query string. Always returns a list ending with
 * an `eof` token.
 *
 * Throws `JsonPathSyntaxError` on unrecognized characters or malformed
 * lexemes such as unterminated strings, invalid escape sequences,
 * leading-zero numbers, or leading-plus numbers.
 */
export function tokenizeQuery(query: string): Token[] {
  const tokens: Token[] = []
  let position = 0

  const fail = (message: string, start: number, end: number, code: JsonPathSyntaxErrorCode): never => {
    throw new JsonPathSyntaxError(message, { query, start, end, code })
  }

  while (position < query.length) {
    const start = position
    const charCode = query.charCodeAt(position)

    // Whitespace per RFC 9535 ABNF: SP / HTAB / LF / CR
    if (isWhitespace(charCode)) {
      while (position < query.length && isWhitespace(query.charCodeAt(position))) {
        position++
      }
      tokens.push({ kind: 'whitespace', text: query.slice(start, position), start, end: position })
      continue
    }

    const singleCharToken = SINGLE_CHAR_TOKENS[charCode]
    if (singleCharToken) {
      position++
      tokens.push({ ...singleCharToken, start, end: position })
      continue
    }

    if (charCode === 0x2e) {
      if (query.charCodeAt(position + 1) === 0x2e) {
        position += 2
        tokens.push({ kind: 'dot-dot', text: '..', start, end: position })
      } else {
        position += 1
        tokens.push({ kind: 'dot', text: '.', start, end: position })
      }
      continue
    }

    if (charCode === 0x21) {
      if (query.charCodeAt(position + 1) === 0x3d) {
        position += 2
        tokens.push({ kind: 'bang-eq', text: '!=', start, end: position })
      } else {
        position += 1
        tokens.push({ kind: 'bang', text: '!', start, end: position })
      }
      continue
    }

    if (charCode === 0x3d) {
      if (query.charCodeAt(position + 1) === 0x3d) {
        position += 2
        tokens.push({ kind: 'eq-eq', text: '==', start, end: position })
        continue
      }
      fail("unexpected character '='", start, start + 1, 'unexpected-character')
    }

    if (charCode === 0x3c) {
      if (query.charCodeAt(position + 1) === 0x3d) {
        position += 2
        tokens.push({ kind: 'le', text: '<=', start, end: position })
      } else {
        position += 1
        tokens.push({ kind: 'lt', text: '<', start, end: position })
      }
      continue
    }

    if (charCode === 0x3e) {
      if (query.charCodeAt(position + 1) === 0x3d) {
        position += 2
        tokens.push({ kind: 'ge', text: '>=', start, end: position })
      } else {
        position += 1
        tokens.push({ kind: 'gt', text: '>', start, end: position })
      }
      continue
    }

    if (charCode === 0x26) {
      if (query.charCodeAt(position + 1) === 0x26) {
        position += 2
        tokens.push({ kind: 'and-and', text: '&&', start, end: position })
        continue
      }
      fail("unexpected character '&'", start, start + 1, 'unexpected-character')
    }

    if (charCode === 0x7c) {
      if (query.charCodeAt(position + 1) === 0x7c) {
        position += 2
        tokens.push({ kind: 'or-or', text: '||', start, end: position })
        continue
      }
      fail("unexpected character '|'", start, start + 1, 'unexpected-character')
    }

    // Strings
    if (charCode === 0x27 || charCode === 0x22) {
      position = readString(query, position, charCode, fail)
      tokens.push({
        kind: 'string-literal',
        text: query.slice(start, position),
        start,
        end: position,
      })
      continue
    }

    // Numbers (including leading minus that is followed by a digit)
    if ((charCode >= 0x30 && charCode <= 0x39) || (charCode === 0x2d && isDigit(query.charCodeAt(position + 1)))) {
      position = readNumber(query, position, fail)
      tokens.push({
        kind: 'number-literal',
        text: query.slice(start, position),
        start,
        end: position,
      })
      continue
    }

    if (charCode === 0x2d || charCode === 0x2b) {
      if (charCode === 0x2b) {
        fail("leading '+' is not allowed", start, start + 1, 'leading-plus')
      } else {
        fail("leading '-' is not allowed here", start, start + 1, 'unexpected-character')
      }
    }

    // Names (member-name-shorthand or keyword or function name)
    if (isNameFirst(charCode)) {
      position = readName(query, position)
      const text = query.slice(start, position)
      const kind: TokenKind = text === 'true' ? 'true' : text === 'false' ? 'false' : text === 'null' ? 'null' : 'name'
      tokens.push({ kind, text, start, end: position })
      continue
    }

    fail(`unexpected character ${JSON.stringify(query[start])}`, start, start + 1, 'unexpected-character')
  }

  tokens.push({ kind: 'eof', text: '', start: position, end: position })
  return tokens
}

function isWhitespace(charCode: number): boolean {
  return charCode === 0x20 || charCode === 0x09 || charCode === 0x0a || charCode === 0x0d
}

function isDigit(charCode: number): boolean {
  return charCode >= 0x30 && charCode <= 0x39
}

function isNameFirst(charCode: number): boolean {
  // ALPHA / "_" / non-ASCII (per RFC 9535 name-first)
  if (charCode === 0x5f) {
    return true
  }
  if (charCode >= 0x41 && charCode <= 0x5a) {
    return true
  }
  if (charCode >= 0x61 && charCode <= 0x7a) {
    return true
  }
  if (charCode >= 0x80 && charCode <= 0xd7ff) {
    return true
  }
  if (charCode >= 0xe000 && charCode <= 0xffff) {
    return true
  }
  return false
}

function isNameChar(charCode: number): boolean {
  return isNameFirst(charCode) || isDigit(charCode)
}

function readName(query: string, position: number): number {
  position += 1
  while (position < query.length && isNameChar(query.charCodeAt(position))) {
    position += 1
  }
  return position
}

function readString(
  query: string,
  start: number,
  quote: number,
  fail: (message: string, startOffset: number, endOffset: number, code: JsonPathSyntaxErrorCode) => never
): number {
  let position = start + 1
  while (position < query.length) {
    const charCode = query.charCodeAt(position)
    if (charCode === quote) {
      return position + 1
    }
    if (charCode === 0x5c) {
      const nextChar = query.charCodeAt(position + 1)
      if (
        nextChar === 0x62 ||
        nextChar === 0x66 ||
        nextChar === 0x6e ||
        nextChar === 0x72 ||
        nextChar === 0x74 ||
        nextChar === 0x2f ||
        nextChar === 0x5c ||
        nextChar === 0x27 ||
        nextChar === 0x22
      ) {
        position += 2
        continue
      }
      if (nextChar === 0x75) {
        if (
          isHex(query.charCodeAt(position + 2)) &&
          isHex(query.charCodeAt(position + 3)) &&
          isHex(query.charCodeAt(position + 4)) &&
          isHex(query.charCodeAt(position + 5))
        ) {
          position += 6
          continue
        }
        fail('invalid \\u escape', position, position + 2, 'invalid-escape')
      }
      fail('invalid escape sequence', position, position + 2, 'invalid-escape')
    }
    if (charCode < 0x20) {
      fail('control character in string literal', position, position + 1, 'unexpected-character')
    }
    position += 1
  }
  fail('unterminated string literal', start, position, 'unterminated-string')
}

function isHex(charCode: number): boolean {
  return (
    (charCode >= 0x30 && charCode <= 0x39) ||
    (charCode >= 0x41 && charCode <= 0x46) ||
    (charCode >= 0x61 && charCode <= 0x66)
  )
}

function readNumber(
  query: string,
  start: number,
  fail: (message: string, startOffset: number, endOffset: number, code: JsonPathSyntaxErrorCode) => never
): number {
  let position = start
  if (query.charCodeAt(position) === 0x2d) {
    position += 1
  }
  if (query.charCodeAt(position) === 0x30) {
    if (isDigit(query.charCodeAt(position + 1))) {
      fail('leading zeros are not allowed', start, position + 2, 'leading-zero')
    }
    position += 1
  } else {
    if (!isDigit(query.charCodeAt(position))) {
      fail('expected a digit', start, position + 1, 'invalid-number')
    }
    while (isDigit(query.charCodeAt(position))) {
      position += 1
    }
  }
  if (query.charCodeAt(position) === 0x2e) {
    position += 1
    if (!isDigit(query.charCodeAt(position))) {
      fail("expected a digit after '.'", position - 1, position + 1, 'invalid-number')
    }
    while (isDigit(query.charCodeAt(position))) {
      position += 1
    }
  }
  const expChar = query.charCodeAt(position)
  if (expChar === 0x65 || expChar === 0x45) {
    position += 1
    if (query.charCodeAt(position) === 0x2b || query.charCodeAt(position) === 0x2d) {
      position += 1
    }
    if (!isDigit(query.charCodeAt(position))) {
      fail('expected a digit in exponent', start, position + 1, 'invalid-number')
    }
    while (isDigit(query.charCodeAt(position))) {
      position += 1
    }
  }
  return position
}
