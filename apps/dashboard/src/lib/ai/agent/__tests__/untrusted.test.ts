import { asUntrusted, sanitizeUntrustedText } from '../untrusted'
import { describe, expect, test } from 'bun:test'

describe('sanitizeUntrustedText', () => {
  test('removes C0/C1 control chars but keeps newline and tab', () => {
    expect(
      sanitizeUntrustedText('\u0000a\u0007b\u001bc\r\td\ne\u007ff\u009fg')
    ).toBe('abc\td\nefg')
  })

  test('removes zero-width and invisible chars', () => {
    // U+200B–U+200F, U+2060, U+FEFF, built from code points so the source
    // stays readable (no literal invisible characters).
    const invisible = String.fromCharCode(0x200b, 0x200f, 0x2060, 0xfeff)
    expect(sanitizeUntrustedText(`a${invisible}b`)).toBe('ab')
  })

  test('collapses runs of 3+ blank lines to one blank line', () => {
    expect(sanitizeUntrustedText('a\n\n\n\nb')).toBe('a\n\nb')
    expect(sanitizeUntrustedText('a\n \n\t\nb')).toBe('a\n\nb')
    // Two newlines (a single blank line) stay as they are.
    expect(sanitizeUntrustedText('a\n\nb')).toBe('a\n\nb')
  })

  test('truncates to maxLen with a trailing ellipsis', () => {
    const out = sanitizeUntrustedText('x'.repeat(10), 5)
    expect(out.length).toBe(5)
    expect(out.startsWith('xxxx')).toBe(true)
    expect(out.endsWith('…')).toBe(true)
    // Short text is untouched.
    expect(sanitizeUntrustedText('short', 5)).toBe('short')
  })

  test('defaults to 2000 chars', () => {
    const out = sanitizeUntrustedText('y'.repeat(3000))
    expect(out.length).toBe(2000)
    expect(out.endsWith('…')).toBe(true)
  })
})

describe('asUntrusted', () => {
  test('wraps text in provenance delimiters', () => {
    expect(asUntrusted('query_log.query', 'SELECT 1')).toBe(
      '<untrusted-data source="query_log.query">\nSELECT 1\n</untrusted-data>'
    )
  })
})
