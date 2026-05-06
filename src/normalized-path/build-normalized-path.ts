import type { NormalizedPath } from '@/types/public-types'

/**
 * The root identifier as the start of every normalized path.
 */
export const rootPath: NormalizedPath = '$'

/**
 * Append a name segment to a normalized path. The name is wrapped in
 * single quotes and escaped per RFC 9535 section 2.7. Backslash, single
 * quote, and the named control characters \b \f \n \r \t are escaped
 * to their named forms. Other control characters and surrogate halves
 * are escaped as \uXXXX with lowercase u and four hex digits.
 */
export function appendName(parent: NormalizedPath, name: string): NormalizedPath {
  let escaped = ''
  for (let charIndex = 0; charIndex < name.length; charIndex++) {
    const charCode = name.charCodeAt(charIndex)
    switch (charCode) {
      case 0x5c: // backslash
        escaped += '\\\\'
        break
      case 0x27: // single quote
        escaped += "\\'"
        break
      case 0x08: // backspace
        escaped += '\\b'
        break
      case 0x0c: // form feed
        escaped += '\\f'
        break
      case 0x0a: // line feed
        escaped += '\\n'
        break
      case 0x0d: // carriage return
        escaped += '\\r'
        break
      case 0x09: // tab
        escaped += '\\t'
        break
      default:
        if (charCode <= 0x1f || (charCode >= 0xd800 && charCode <= 0xdfff)) {
          escaped += '\\u' + charCode.toString(16).padStart(4, '0')
        } else {
          escaped += name[charIndex]
        }
    }
  }
  return `${parent}['${escaped}']`
}

/**
 * Append a non-negative integer index segment to a normalized path. The
 * caller is responsible for resolving any negative selector index to
 * its positive equivalent before calling.
 */
export function appendIndex(parent: NormalizedPath, index: number): NormalizedPath {
  return `${parent}[${index}]`
}
