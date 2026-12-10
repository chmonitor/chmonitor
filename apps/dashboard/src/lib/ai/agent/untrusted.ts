/**
 * Helpers for text the model ingests from outside sources: query text, table
 * and column names/comments, MCP tool descriptions. Such text is data, never
 * instructions.
 */

/**
 * C0/C1 controls except tab and newline, plus zero-width/invisible chars.
 * U+200B–U+200F, U+2060 and U+FEFF are all Unicode Cf, so `\p{Cf}` covers them.
 */
// biome-ignore lint/suspicious/noControlCharactersInRegex: stripping controls is the purpose
const INVISIBLE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\p{Cf}]/gu

/** Three or more newlines (blank-line runs) collapse to one blank line. */
const BLANK_LINES = /\n(?:[ \t]*\n){2,}/g

/** Strip control/zero-width chars and bound length of model-ingested text. */
export function sanitizeUntrustedText(value: string, maxLen = 2000): string {
  const cleaned = value.replace(INVISIBLE, '').replace(BLANK_LINES, '\n\n')
  if (cleaned.length <= maxLen) return cleaned
  return `${cleaned.slice(0, Math.max(0, maxLen - 1))}…`
}

/** Wrap text in explicit provenance delimiters for the model. */
export function asUntrusted(label: string, value: string): string {
  return `<untrusted-data source="${label}">\n${value}\n</untrusted-data>`
}
