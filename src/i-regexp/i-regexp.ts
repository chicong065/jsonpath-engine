import { JsonPathTypeError } from '@/errors/jsonpath-errors'

// RFC 9485 section 3.4: XML NameStartChar ranges (minus the colon, per ABNF).
// Used both as a positive class for \i and negated for \I.
const NAME_START_RANGES = 'A-Z_a-zÀ-ÖØ-öø-˿Ͱ-ͽͿ-῿‌-‍⁰-↏Ⰰ-⿯、-퟿豈-﷏ﷰ-�'

// RFC 9485 section 3.4: extra ranges that XML NameChar adds on top of NameStartChar.
// The name-continue class (\c) is the union of NAME_START_RANGES and these extras.
const NAME_CONTINUE_EXTRAS = '\\-\\.0-9·̀-ͯ‿-⁀'

// Expanded JS character class strings for the four i-regexp-specific shortcuts.
// These are emitted verbatim in place of \i, \I, \c, \C at the top level.
const IREGEXP_CHAR_CLASS: Readonly<Record<string, string>> = {
  i: `[${NAME_START_RANGES}]`,
  I: `[^${NAME_START_RANGES}]`,
  c: `[${NAME_START_RANGES}${NAME_CONTINUE_EXTRAS}]`,
  C: `[^${NAME_START_RANGES}${NAME_CONTINUE_EXTRAS}]`,
}

// Walker state threaded through every recursive-descent function.
type WalkerState = {
  readonly pattern: string
  position: number
  output: string
}

function throwInvalid(state: WalkerState, message: string): never {
  throw new JsonPathTypeError(message, {
    query: state.pattern,
    start: state.position,
    end: state.position + 1,
    code: 'wrong-arg-type',
  })
}

function currentChar(state: WalkerState): string {
  return state.pattern[state.position] ?? ''
}

function peekChar(state: WalkerState, offset: number): string {
  return state.pattern[state.position + offset] ?? ''
}

function consumeChar(state: WalkerState): string {
  const char = state.pattern[state.position] ?? ''
  state.position += 1
  return char
}

function emitText(state: WalkerState, text: string): void {
  state.output += text
}

function isAtEnd(state: WalkerState): boolean {
  return state.position >= state.pattern.length
}

function isDigitChar(char: string): boolean {
  return char >= '0' && char <= '9'
}

// Walk one i-regexp atom and its optional quantifier suffix. The insideGroup
// flag controls whether ')' is treated as the end of a group or as an error.
// Returns without consuming ')' so the caller can handle the closing paren.
function walkPatternBody(state: WalkerState, insideGroup: boolean): void {
  while (!isAtEnd(state)) {
    const char = currentChar(state)

    if (char === ')') {
      if (insideGroup) {
        return
      }
      throwInvalid(state, "unmatched ')' in i-regexp pattern")
    }

    if (char === '|') {
      emitText(state, consumeChar(state))
      continue
    }

    if (char === '.') {
      // Per RFC 9485 section 4, the i-regexp dot matches any character
      // except U+000A (LF) and U+000D (CR). The JS regex dot excludes more
      // line terminators, so the translation makes the difference explicit.
      consumeChar(state)
      emitText(state, '(?:[^\\n\\r])')
      walkQuantifier(state)
      continue
    }

    if (char === '(') {
      walkGroup(state)
      walkQuantifier(state)
      continue
    }

    if (char === '[') {
      walkCharClass(state)
      walkQuantifier(state)
      continue
    }

    if (char === '\\') {
      walkEscape(state)
      walkQuantifier(state)
      continue
    }

    // Plain literal character: pass through unchanged.
    emitText(state, consumeChar(state))
    walkQuantifier(state)
  }
}

// Walk a quantifier suffix (?, +, *, {N}, {N,}, {N,M}) if one is present.
// Rejects lazy variants (e.g. +?, *?, {N,M}?).
function walkQuantifier(state: WalkerState): void {
  const char = currentChar(state)

  if (char === '?' || char === '+' || char === '*') {
    emitText(state, consumeChar(state))
    if (currentChar(state) === '?') {
      throwInvalid(state, 'i-regexp does not allow lazy quantifiers')
    }
    return
  }

  if (char === '{') {
    walkBraceQuantifier(state)
    if (currentChar(state) === '?') {
      throwInvalid(state, 'i-regexp does not allow lazy quantifiers')
    }
  }
}

// Walk a brace quantifier: {N}, {N,}, or {N,M}.
function walkBraceQuantifier(state: WalkerState): void {
  emitText(state, consumeChar(state)) // '{'
  if (!isDigitChar(currentChar(state))) {
    throwInvalid(state, "expected a digit after '{' in quantifier")
  }
  while (isDigitChar(currentChar(state))) {
    emitText(state, consumeChar(state))
  }
  if (currentChar(state) === '}') {
    emitText(state, consumeChar(state))
    return
  }
  if (currentChar(state) !== ',') {
    throwInvalid(state, "expected ',' or '}' in brace quantifier")
  }
  emitText(state, consumeChar(state)) // ','
  while (isDigitChar(currentChar(state))) {
    emitText(state, consumeChar(state))
  }
  if (currentChar(state) !== '}') {
    throwInvalid(state, "expected '}' to close brace quantifier")
  }
  emitText(state, consumeChar(state))
}

// Walk a group: capturing (...) or non-capturing (?:...).
// Rejects all other (?...) forms (lookaheads, lookbehinds, inline flags).
function walkGroup(state: WalkerState): void {
  emitText(state, consumeChar(state)) // '('

  if (currentChar(state) === '?') {
    if (peekChar(state, 1) === ':') {
      // Non-capturing group (?:...).
      emitText(state, consumeChar(state)) // '?'
      emitText(state, consumeChar(state)) // ':'
      walkPatternBody(state, true)
      if (currentChar(state) !== ')') {
        throwInvalid(state, "expected ')' to close non-capturing group")
      }
      emitText(state, consumeChar(state))
      return
    }
    // Any other (?...) form: lookahead, lookbehind, inline flag, named group.
    throwInvalid(state, 'i-regexp does not allow lookaheads, lookbehinds, or inline flags')
  }

  // Capturing group.
  walkPatternBody(state, true)
  if (currentChar(state) !== ')') {
    throwInvalid(state, "expected ')' to close capturing group")
  }
  emitText(state, consumeChar(state))
}

// Walk a bracket character class [...] or [^...].
function walkCharClass(state: WalkerState): void {
  emitText(state, consumeChar(state)) // '['
  if (currentChar(state) === '^') {
    emitText(state, consumeChar(state))
  }
  // A literal ']' as the first character inside a class does not close it.
  if (currentChar(state) === ']') {
    emitText(state, consumeChar(state))
  }
  while (!isAtEnd(state) && currentChar(state) !== ']') {
    if (currentChar(state) === '\\') {
      walkCharClassEscape(state)
    } else {
      emitText(state, consumeChar(state))
    }
  }
  if (currentChar(state) !== ']') {
    throwInvalid(state, 'unterminated character class')
  }
  emitText(state, consumeChar(state))
}

// Walk an escape sequence inside a bracket character class.
// When \i, \I, \c, or \C appear here, emit their range content directly
// (without outer brackets, since we are already inside a class).
function walkCharClassEscape(state: WalkerState): void {
  consumeChar(state) // backslash
  const escapedChar = currentChar(state)

  if (escapedChar === '') {
    throwInvalid(state, 'unexpected end of pattern after backslash in character class')
  }

  if (isDigitChar(escapedChar)) {
    throwInvalid(state, 'i-regexp does not allow backreferences')
  }

  if (escapedChar === 'i' || escapedChar === 'c') {
    consumeChar(state)
    emitText(state, NAME_START_RANGES)
    if (escapedChar === 'c') {
      emitText(state, NAME_CONTINUE_EXTRAS)
    }
    return
  }

  // \I and \C inside a class: emit the positive range. The surrounding [^...]
  // or [^...] on the class itself is the caller's responsibility. Approximation
  // consistent with common i-regexp tooling.
  if (escapedChar === 'I' || escapedChar === 'C') {
    consumeChar(state)
    emitText(state, NAME_START_RANGES)
    if (escapedChar === 'C') {
      emitText(state, NAME_CONTINUE_EXTRAS)
    }
    return
  }

  // Unicode property escapes \p{...} and \P{...}.
  if (escapedChar === 'p' || escapedChar === 'P') {
    const propertyLetter = consumeChar(state)
    if (currentChar(state) !== '{') {
      throwInvalid(state, "expected '{' after \\p or \\P in character class")
    }
    emitText(state, `\\${propertyLetter}`)
    emitText(state, consumeChar(state)) // '{'
    while (!isAtEnd(state) && currentChar(state) !== '}') {
      emitText(state, consumeChar(state))
    }
    if (currentChar(state) !== '}') {
      throwInvalid(state, 'unterminated \\p{...} escape in character class')
    }
    emitText(state, consumeChar(state))
    return
  }

  // All other escapes pass through unchanged.
  emitText(state, '\\')
  emitText(state, consumeChar(state))
}

// Walk an escape sequence at the top level (outside a character class).
function walkEscape(state: WalkerState): void {
  consumeChar(state) // backslash
  const escapedChar = currentChar(state)

  if (escapedChar === '') {
    throwInvalid(state, 'unexpected end of pattern after backslash')
  }

  // Backreferences \1 through \9.
  if (isDigitChar(escapedChar) && escapedChar !== '0') {
    throwInvalid(state, 'i-regexp does not allow backreferences')
  }

  // i-regexp-specific shortcuts: expand to JS-compatible character classes.
  if (escapedChar === 'i' || escapedChar === 'I' || escapedChar === 'c' || escapedChar === 'C') {
    consumeChar(state)
    emitText(state, IREGEXP_CHAR_CLASS[escapedChar]!)
    return
  }

  // Unicode property escapes \p{...} and \P{...}.
  if (escapedChar === 'p' || escapedChar === 'P') {
    const propertyLetter = consumeChar(state)
    if (currentChar(state) !== '{') {
      throwInvalid(state, "expected '{' after \\p or \\P")
    }
    emitText(state, `\\${propertyLetter}`)
    emitText(state, consumeChar(state)) // '{'
    while (!isAtEnd(state) && currentChar(state) !== '}') {
      emitText(state, consumeChar(state))
    }
    if (currentChar(state) !== '}') {
      throwInvalid(state, 'unterminated \\p{...} escape')
    }
    emitText(state, consumeChar(state))
    return
  }

  // All other recognized escapes (e.g. \d, \s, \w, \n, \r, \t, \\, \., etc.)
  // are valid in both i-regexp and JS regex. Pass through unchanged.
  emitText(state, '\\')
  emitText(state, consumeChar(state))
}

/**
 * Validate that a pattern conforms to RFC 9485 i-regexp grammar.
 * Throws JsonPathTypeError with code wrong-arg-type if it does not.
 * Returns void on success.
 */
export function validateIRegexp(pattern: string): void {
  translateIRegexp(pattern)
}

/**
 * Translate an RFC 9485 i-regexp pattern to an equivalent ECMAScript
 * RegExp source string. The caller decides anchoring. For RFC 9535 match(),
 * wrap with ^( ... )$ before constructing the RegExp. For search(), use
 * the translation as is. Throws JsonPathTypeError if the pattern is
 * not a valid i-regexp.
 */
export function translateIRegexp(pattern: string): string {
  const state = { pattern, position: 0, output: '' } satisfies WalkerState
  walkPatternBody(state, false)
  return state.output
}
