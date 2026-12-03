/**
 * PeerDB log-pattern alerting.
 *
 * Per-mirror alerts dedup under `peerdb-mirror-health:<flow-slug>`, so one
 * root cause across 40 mirrors used to mean 40 alerts. This module groups the
 * ERROR-log messages the collector already read by
 * {@link fingerprintLogMessage} and yields ONE condition per pattern, keyed
 * `peerdb-log-pattern:<stable hash of fingerprint>`, listing the affected
 * mirrors and the count.
 *
 * Pure: no I/O, no store writes. The cycle (`./alert-cycle`) decides delivery
 * from the persisted alert state, which doubles as the "seen" set — a pattern
 * with a firing record has been seen; recovery clears the record (existing
 * `decideNotification` semantics), so a pattern that comes back is new again.
 */

import type { AlertStateRecord } from '@/lib/health/alert-state-store'
import type { PeerDBLogAlertLevel } from './log-alert-settings'

import { PEERDB_LOG_PATTERN_RULE_ID } from './alert-rule-ids'
import { DEFAULT_PEERDB_LOG_PATTERN_SPIKE_COUNT } from './log-alert-settings'
import { fingerprintLogMessage } from './log-fingerprint'

/** Base rule id; each pattern dedups under `<base>:<hash>`. */
export { PEERDB_LOG_PATTERN_RULE_ID }

/**
 * ERROR entries of one pattern in a single tick at which the pattern escalates
 * to a critical "rate spike". The collector reads at most 100 ERROR rows per
 * mirror, so this counts rows across the whole fleet's sampled pages.
 */
export const PEERDB_LOG_PATTERN_SPIKE_COUNT =
  DEFAULT_PEERDB_LOG_PATTERN_SPIKE_COUNT

/** Patterns evaluated per tick, busiest first — bounds the fan-out. */
export const PEERDB_LOG_PATTERN_MAX_PATTERNS = 20

/** Mirrors named in a label before collapsing to `+N more`. */
export const PEERDB_LOG_PATTERN_MAX_MIRRORS_LISTED = 10

/** Patterns listed in a grouped alert before collapsing to `+N more`. */
export const PEERDB_LOG_PATTERN_MAX_GROUP_LISTED = 10

/** Longest fingerprint carried into a title/label. */
const MAX_PATTERN_CHARS = 160

export interface PeerDBLogPattern {
  ruleId: string
  fingerprint: string
  /** ERROR entries matching this pattern this tick. */
  count: number
  /** Distinct affected mirrors, sorted. */
  mirrors: string[]
}

/** FNV-1a 32-bit, hex. Stable across runtimes and process restarts. */
export function hashLogFingerprint(fingerprint: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < fingerprint.length; i++) {
    h ^= fingerprint.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

export function peerDBLogPatternRuleId(fingerprint: string): string {
  return `${PEERDB_LOG_PATTERN_RULE_ID}:${hashLogFingerprint(fingerprint)}`
}

/**
 * Group raw ERROR messages by fingerprint. Messages that normalize to `''`
 * are dropped. Busiest pattern first, capped at
 * {@link PEERDB_LOG_PATTERN_MAX_PATTERNS}.
 */
export function groupPeerDBErrorPatterns(
  entries: ReadonlyArray<{ flowName: string; message: string }>
): PeerDBLogPattern[] {
  const byFp = new Map<string, { count: number; mirrors: Set<string> }>()
  for (const e of entries) {
    const fp = fingerprintLogMessage(e.message)
    if (fp === '') continue
    const g = byFp.get(fp) ?? { count: 0, mirrors: new Set<string>() }
    g.count++
    g.mirrors.add(e.flowName)
    byFp.set(fp, g)
  }
  return [...byFp.entries()]
    .map(([fingerprint, g]) => ({
      ruleId: peerDBLogPatternRuleId(fingerprint),
      fingerprint,
      count: g.count,
      mirrors: [...g.mirrors].sort(),
    }))
    .sort(
      (a, b) => b.count - a.count || a.fingerprint.localeCompare(b.fingerprint)
    )
    .slice(0, PEERDB_LOG_PATTERN_MAX_PATTERNS)
}

/**
 * Whether a present pattern should be dispatched this tick:
 * - `spike` (critical) when `count >= spikeCount`, every tick — the shared
 *   dedup/cooldown in `dispatchFinding` keeps that to one notification;
 * - `new` (warning) when the pattern is not currently firing (no record, or a
 *   record still confirming via hysteresis);
 * - `null` when it is already firing below the spike threshold: it was
 *   reported once and is not re-sent every tick.
 */
export function decidePeerDBLogPatternAlert(
  pattern: Pick<PeerDBLogPattern, 'count'>,
  prev: AlertStateRecord | undefined,
  spikeCount: number = PEERDB_LOG_PATTERN_SPIKE_COUNT
): 'new' | 'spike' | null {
  if (pattern.count >= spikeCount) return 'spike'
  if (!prev || prev.severity === 'ok') return 'new'
  return null
}

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

export function formatPeerDBLogPatternTitle(
  pattern: PeerDBLogPattern,
  kind: 'new' | 'spike'
): string {
  const what = kind === 'spike' ? 'PeerDB error spike' : 'New PeerDB error'
  return `${what}: ${clip(pattern.fingerprint, 80)}`
}

export function formatPeerDBLogPatternLabel(pattern: PeerDBLogPattern): string {
  const shown = pattern.mirrors.slice(0, PEERDB_LOG_PATTERN_MAX_MIRRORS_LISTED)
  const more = pattern.mirrors.length - shown.length
  const n = pattern.mirrors.length
  return `${pattern.count} error${pattern.count === 1 ? '' : 's'} across ${n} mirror${n === 1 ? '' : 's'} (${shown.join(', ')}${more > 0 ? `, +${more} more` : ''}): ${clip(pattern.fingerprint, MAX_PATTERN_CHARS)}`
}

/**
 * Dedup id for one grouped "new patterns" alert: a hash of the member
 * fingerprints, so the same set is one condition and a different set is a new
 * one. It shares the `peerdb-log-pattern:` prefix, so mutes, hysteresis and
 * cooldown settings written for the base rule apply to it as well.
 */
// The id hashes the member set on purpose. While a group is held (maintenance,
// quiet hours, ack, hysteresis) the same members give the same id, so the
// pending state carries over to the next tick. When membership changes the
// group gets a new id and is evaluated fresh. A fixed key would be deduped
// against the first group, and patterns that join later would never notify.
export function peerDBLogPatternGroupRuleId(
  patterns: ReadonlyArray<Pick<PeerDBLogPattern, 'ruleId'>>
): string {
  const members = patterns
    .map((p) => p.ruleId)
    .sort()
    .join(',')
  return `${PEERDB_LOG_PATTERN_RULE_ID}:${PEERDB_LOG_PATTERN_GROUP_SEGMENT}:${hashLogFingerprint(members)}`
}

/** Id segment that marks a grouped alert, as opposed to a fingerprint hash. */
export const PEERDB_LOG_PATTERN_GROUP_SEGMENT = 'group'

/** True for a grouped-alert id built by {@link peerDBLogPatternGroupRuleId}. */
export function isPeerDBLogPatternGroupRuleId(ruleId: string): boolean {
  return ruleId.startsWith(
    `${PEERDB_LOG_PATTERN_RULE_ID}:${PEERDB_LOG_PATTERN_GROUP_SEGMENT}:`
  )
}

/** "log patterns" when WARN logs are read too, "error patterns" otherwise. */
export function formatPeerDBLogPatternGroupTitle(
  count: number,
  logLevel: PeerDBLogAlertLevel = 'error'
): string {
  return `${count} new PeerDB ${logLevel === 'warn' ? 'log' : 'error'} patterns`
}

/** One bullet per pattern, busiest first, capped with a `+N more` line. */
export function formatPeerDBLogPatternGroupLabel(
  patterns: readonly PeerDBLogPattern[]
): string {
  const shown = patterns.slice(0, PEERDB_LOG_PATTERN_MAX_GROUP_LISTED)
  const more = patterns.length - shown.length
  const lines = shown.map((p) => {
    const n = p.mirrors.length
    return `- ${clip(p.fingerprint, 80)} (${p.count} error${p.count === 1 ? '' : 's'}, ${n} mirror${n === 1 ? '' : 's'})`
  })
  if (more > 0) lines.push(`- +${more} more`)
  return lines.join('\n')
}
