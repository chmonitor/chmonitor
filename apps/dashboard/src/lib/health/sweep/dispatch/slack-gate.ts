/**
 * Slack-only anti-spam gates for the sweep's dispatch.
 *
 * Two small decisions that keep a busy Slack channel readable:
 *
 *  - a destination that was posted to less than the cooldown ago waits before
 *    its next post, so changes that arrive minutes apart go out as one message
 *    (the cooldown clock is a marker in the alert state store, which rides the
 *    normal D1 hydrate and flush like the long-firing digest markers);
 *  - warnings of rules named in `HEALTH_ALERT_SLACK_SUMMARY_RULES` never post
 *    live; they appear in the daily summary (see `long-firing.ts`).
 */

import type { AlertDecision } from './../../alert-state-store'
import type { Severity } from './../suppression'

import { alertStateStore } from './../../alert-state-store'
import { globToRegExp } from './../../glob'

/**
 * Host id of sweep bookkeeping records. Negative so it can never collide with
 * an env-configured host; `readAlertStates` hides it from the state UI.
 */
export const MARKER_HOST_ID = -1

/** Short stable hash (FNV-1a) so a marker key never carries a URL or token. */
export function shortHash(input: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

const postMarkerKey = (url: string): string =>
  `${MARKER_HOST_ID}:slack-post:${shortHash(url)}`

/** Whether `url` was posted to less than `cooldownMs` before `now`. */
export function slackInCooldown(
  url: string,
  cooldownMs: number,
  now: number
): boolean {
  if (cooldownMs <= 0) return false
  const marker = alertStateStore.get(postMarkerKey(url))
  return marker !== undefined && now - marker.notifiedAt < cooldownMs
}

/** Start the cooldown of `url`. Severity `ok` keeps the marker out of every open count. */
export function stampSlackPost(url: string, now: number): void {
  alertStateStore.set(postMarkerKey(url), {
    severity: 'ok',
    updatedAt: now,
    notifiedAt: now,
  })
}

/**
 * Whether a finding reaches Slack only in the daily summary: a warning (or the
 * recovery of one) of a rule in the summary list.
 */
export function isSlackSummaryOnly(
  rules: readonly string[] | undefined,
  finding: {
    ruleId: string
    effective: Severity
    isRecovery: boolean
    decision: Pick<AlertDecision, 'previousSeverity'>
  }
): boolean {
  if (!rules || rules.length === 0) return false
  const severity = finding.isRecovery
    ? finding.decision.previousSeverity
    : finding.effective
  return (
    severity === 'warning' &&
    rules.some((pattern) => globToRegExp(pattern).test(finding.ruleId))
  )
}
