/**
 * Per-destination notification cap for one sweep (#4444).
 *
 * A sweep that finds many conditions would otherwise send one message per
 * finding to every channel that does not group in-pass (email, ntfy, Pushover,
 * Discord, ...). The guard counts the individual messages each destination
 * gets this sweep. Up to `max` go out as usual; the rest are remembered and
 * rolled into ONE summary message per destination at the end of the sweep.
 *
 * The guard only does the counting and the summary wording. Sending stays with
 * each channel: the caller hands `admit` a `send` closure that delivers the
 * summary through that channel's own formatter.
 */

import type { FindingContext } from './finding-context'

/** Rule id the summary message is recorded under in alert history. */
export const STORM_SUMMARY_RULE_ID = 'alert-storm-summary'

/**
 * A short non-reversible tag for a secret, so a destination key can tell two
 * credentials apart without holding the raw value. Keys stay in memory and are
 * never logged; this is defence in depth, not a security hash.
 */
export function secretFingerprint(secret: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < secret.length; i++) {
    hash ^= secret.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16)
}

/** Rule titles listed in one summary before the rest are folded into "and N more". */
const MAX_TITLES = 10

export interface StormSummary {
  /** Notifications rolled into this summary. */
  count: number
  /** A synthetic finding the channel's normal dispatcher can send as is. */
  finding: FindingContext
}

/** Sends one summary; resolves `true` when the destination accepted it. */
type SendSummary = (summary: StormSummary) => Promise<boolean>
/** Called once per held-back finding with whether its summary was delivered. */
type OnSummaryResult = (delivered: boolean) => void

interface CappedDestination {
  entries: FindingContext[]
  results: (OnSummaryResult | undefined)[]
  send: SendSummary
}

function titleOf(entry: FindingContext): string {
  return entry.isRecovery ? `${entry.ruleTitle} (resolved)` : entry.ruleTitle
}

/**
 * Build the summary for the notifications a destination did not get one by
 * one. Pure, so the wording is testable without a channel.
 */
export function buildStormSummary(
  entries: readonly FindingContext[]
): StormSummary {
  const first = entries[0] as FindingContext
  const count = entries.length
  const titles = [...new Set(entries.map(titleOf))]
  const shown = titles.slice(0, MAX_TITLES).join(', ')
  const rest = titles.length - MAX_TITLES
  const list = rest > 0 ? `${shown}, and ${rest} more` : shown
  const title = `+${count} more alert${count === 1 ? '' : 's'}`
  const text = `${title}: ${list} — see dashboard`

  const allRecoveries = entries.every((e) => e.isRecovery)
  const effective = entries.some(
    (e) => !e.isRecovery && e.effective === 'critical'
  )
    ? 'critical'
    : entries.some((e) => !e.isRecovery && e.effective === 'warning')
      ? 'warning'
      : first.effective
  const sameHost = entries.every((e) => e.hostId === first.hostId)

  return {
    count,
    finding: {
      hostId: first.hostId,
      hostLabel: sameHost ? first.hostLabel : 'multiple hosts',
      ruleId: STORM_SUMMARY_RULE_ID,
      ruleTitle: title,
      label: `${list} — see dashboard`,
      value: null,
      effective,
      isRecovery: allRecoveries,
      decision: {
        notify: true,
        kind: allRecoveries ? 'recovery' : 'new',
        severity: allRecoveries ? 'ok' : effective,
        // A recovery is judged against the severity it recovered from.
        previousSeverity: allRecoveries
          ? first.decision.previousSeverity
          : 'ok',
      },
      text,
      ...(first.identity && { identity: first.identity }),
    },
  }
}

export interface StormGuard {
  /**
   * Count one notification to `destination`. Returns `true` when it may be
   * sent now. Returns `false` when the destination is over its cap: the
   * finding is remembered and `send` is kept for the summary.
   */
  admit: (
    destination: string,
    finding: FindingContext,
    send: SendSummary,
    onResult?: OnSummaryResult
  ) => boolean
  /**
   * Send one summary per capped destination and report each held-back
   * finding's outcome. Returns how many summaries were delivered.
   */
  flush: () => Promise<number>
  /** Notifications held back so far this sweep. */
  readonly cappedCount: number
}

/**
 * `max <= 0` turns the cap off: every notification is admitted. Critical
 * alerts are always admitted and do not count toward the cap.
 */
export function createStormGuard(max: number): StormGuard {
  const sent = new Map<string, number>()
  const capped = new Map<string, CappedDestination>()
  let cappedCount = 0

  return {
    admit(destination, finding, send, onResult) {
      if (max <= 0) return true
      // A critical alert is always sent on its own; only warnings and
      // recoveries are rolled up.
      if (!finding.isRecovery && finding.effective === 'critical') return true
      const n = sent.get(destination) ?? 0
      if (n < max) {
        sent.set(destination, n + 1)
        return true
      }
      const held = capped.get(destination)
      if (held) {
        held.entries.push(finding)
        held.results.push(onResult)
      } else {
        capped.set(destination, {
          entries: [finding],
          results: [onResult],
          send,
        })
      }
      cappedCount++
      return false
    },
    async flush() {
      let summaries = 0
      for (const { entries, results, send } of capped.values()) {
        let delivered = false
        try {
          delivered = await send(buildStormSummary(entries))
        } catch {
          // Channel dispatchers fail open; a throw counts as a failed send
          // and must not stop the other destinations' summaries.
        }
        if (delivered) summaries++
        for (const report of results) {
          try {
            report?.(delivered)
          } catch {
            // One finding's callback must not stop the rest.
          }
        }
      }
      capped.clear()
      return summaries
    },
    get cappedCount() {
      return cappedCount
    },
  }
}
