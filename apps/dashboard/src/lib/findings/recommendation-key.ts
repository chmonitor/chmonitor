/**
 * Stable identity for advisor recommendations.
 *
 * The advisor re-derives its recommendations on every run, so a
 * recommendation has no row id to remember it by. This key is the identity a
 * lifecycle store can upsert on: the same recommendation keeps the same key
 * across runs even when the numbers in its text moved ("12 GiB" → "15 GiB"),
 * while a different host, category or sentence gets a different key.
 *
 * Normalization is part of the contract: once a key is stored, changing it
 * fragments history. Volatile parts are replaced with `#` before hashing:
 * durations first (so "5s" and "250 ms" collapse alike), then any remaining
 * numeric literal (so "42.5%" and "43%" collapse alike).
 *
 * Known trade-off: because every number is stripped, two recommendations that
 * differ ONLY by a number ("Drop table t1" vs "Drop table t2") collide. The
 * identity is meant to be widened by the lifecycle build plan with a
 * structured target object (see docs/knowledge/advisor-recommendation-lifecycle.md);
 * this text-only key is the fallback.
 *
 * Pure: no I/O, no dependencies.
 */

export interface RecommendationIdentity {
  hostId: number
  category: string
  title: string
  detail?: string
}

/**
 * Field separator for the hash input. Normalization collapses all whitespace
 * to single spaces, so a NUL byte can never appear in a normalized field and
 * two different field splits can never produce the same input string.
 */
const FIELD_SEP = '\u0000'

/**
 * Duration literals, longest unit spelling first so "5 min" does not match the
 * bare `m` alternative. A trailing word boundary keeps "100 MB" from matching
 * `100 m`.
 */
const DURATION =
  /\d+(?:\.\d+)?\s*(?:ns|µs|us|ms|seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|s|m|h|d)\b/gi

/** Any remaining number, including decimals, thousands separators and `%`. */
const NUMBER = /\d+(?:[.,]\d+)*%?/g

/** Collapse whitespace and replace volatile numbers with a placeholder. */
function normalizeText(value: string): string {
  return value
    .replace(DURATION, '#')
    .replace(NUMBER, '#')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Category is an enum-like route value; case and padding are not identity. */
function normalizeCategory(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase()
}

/**
 * FNV-1a 32-bit, hex. Synchronous, dependency-free and stable across runtimes
 * (the repo already uses the same algorithm in a few leaf modules). WebCrypto
 * is not an option here: `crypto.subtle.digest` is async and this key must be
 * computed synchronously.
 */
function fnv1a(input: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

/**
 * Deterministic key that ignores volatile numbers in the text.
 *
 * Format: `rec:<hostId>:<8 hex chars>`. The host is repeated in the readable
 * prefix so a key is easy to eyeball in logs; the hash itself already covers
 * every field.
 */
export function recommendationKey(input: RecommendationIdentity): string {
  const material = [
    String(input.hostId),
    normalizeCategory(input.category),
    normalizeText(input.title),
    normalizeText(input.detail ?? ''),
  ].join(FIELD_SEP)
  return `rec:${input.hostId}:${fnv1a(material)}`
}
