import { JsonPathSyntaxError } from '@/errors/jsonpath-errors'

/**
 * Decode a rawTokenText string-literal token (including its enclosing quote
 * characters) into the corresponding JS string value. Validates and
 * decodes backslash escape sequences, enforces the RFC 9535 quote-
 * specific escaping rules, and validates surrogate-pair sequences.
 *
 * Used by both `parseLiteral` (for filter expressions and function
 * arguments) and the bracketed name selector parser, which need
 * identical decoding semantics.
 */
export function decodeStringLiteral(rawTokenText: string, tokenStart: number, query: string): string {
  const isSingleQuoted = rawTokenText[0]! === "'"
  const innerContents = rawTokenText.slice(1, -1)
  let decoded = ''
  let charIndex = 0
  while (charIndex < innerContents.length) {
    const charCode = innerContents.charCodeAt(charIndex)
    if (charCode === 0x5c) {
      const nextChar = innerContents.charCodeAt(charIndex + 1)
      if (nextChar === 0x62) {
        decoded += '\b'
        charIndex += 2
        continue
      }
      if (nextChar === 0x66) {
        decoded += '\f'
        charIndex += 2
        continue
      }
      if (nextChar === 0x6e) {
        decoded += '\n'
        charIndex += 2
        continue
      }
      if (nextChar === 0x72) {
        decoded += '\r'
        charIndex += 2
        continue
      }
      if (nextChar === 0x74) {
        decoded += '\t'
        charIndex += 2
        continue
      }
      if (nextChar === 0x2f) {
        decoded += '/'
        charIndex += 2
        continue
      }
      if (nextChar === 0x5c) {
        decoded += '\\'
        charIndex += 2
        continue
      }
      // Single-quote escape: only valid inside single-quoted strings.
      if (nextChar === 0x27) {
        if (!isSingleQuoted) {
          throw new JsonPathSyntaxError("escaped single quote '\\'' is not allowed in a double-quoted string", {
            query,
            start: tokenStart + 1 + charIndex,
            end: tokenStart + 1 + charIndex + 2,
            code: 'invalid-escape',
          })
        }
        decoded += "'"
        charIndex += 2
        continue
      }
      // Double-quote escape: only valid inside double-quoted strings.
      if (nextChar === 0x22) {
        if (isSingleQuoted) {
          throw new JsonPathSyntaxError("escaped double quote '\\\"' is not allowed in a single-quoted string", {
            query,
            start: tokenStart + 1 + charIndex,
            end: tokenStart + 1 + charIndex + 2,
            code: 'invalid-escape',
          })
        }
        decoded += '"'
        charIndex += 2
        continue
      }
      if (nextChar === 0x75) {
        const hexDigits = innerContents.slice(charIndex + 2, charIndex + 6)
        if (!/^[0-9A-Fa-f]{4}$/.test(hexDigits)) {
          throw new JsonPathSyntaxError('invalid \\u escape', {
            query,
            start: tokenStart + 1 + charIndex,
            end: tokenStart + 1 + charIndex + 6,
            code: 'invalid-escape',
          })
        }
        const codePoint = Number.parseInt(hexDigits, 16)
        // Surrogate validation. A high surrogate must be immediately
        // followed by a low surrogate to form a valid surrogate pair.
        if (codePoint >= 0xd800 && codePoint <= 0xdbff) {
          const nextEscapeStart = charIndex + 6
          if (
            innerContents.charCodeAt(nextEscapeStart) === 0x5c &&
            innerContents.charCodeAt(nextEscapeStart + 1) === 0x75
          ) {
            const lowSurrogateHexDigits = innerContents.slice(nextEscapeStart + 2, nextEscapeStart + 6)
            if (/^[0-9A-Fa-f]{4}$/.test(lowSurrogateHexDigits)) {
              const lowSurrogateCodePoint = Number.parseInt(lowSurrogateHexDigits, 16)
              if (lowSurrogateCodePoint >= 0xdc00 && lowSurrogateCodePoint <= 0xdfff) {
                decoded += String.fromCharCode(codePoint, lowSurrogateCodePoint)
                charIndex = nextEscapeStart + 6
                continue
              }
            }
          }
          throw new JsonPathSyntaxError('lone high surrogate \\u escape must be followed by a low surrogate', {
            query,
            start: tokenStart + 1 + charIndex,
            end: tokenStart + 1 + charIndex + 6,
            code: 'invalid-utf16',
          })
        }
        if (codePoint >= 0xdc00 && codePoint <= 0xdfff) {
          throw new JsonPathSyntaxError('lone low surrogate \\u escape is not allowed', {
            query,
            start: tokenStart + 1 + charIndex,
            end: tokenStart + 1 + charIndex + 6,
            code: 'invalid-utf16',
          })
        }
        decoded += String.fromCharCode(codePoint)
        charIndex += 6
        continue
      }
      throw new JsonPathSyntaxError('invalid escape sequence', {
        query,
        start: tokenStart + 1 + charIndex,
        end: tokenStart + 1 + charIndex + 2,
        code: 'invalid-escape',
      })
    }
    decoded += innerContents[charIndex]
    charIndex += 1
  }
  return decoded
}
