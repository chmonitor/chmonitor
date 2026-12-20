/**
 * Plain-text alert messages for chat channels (pure).
 *
 * One short message per update: what is wrong, where, since when and what
 * changed since the last post. No tables, markup, buttons or emoji. This
 * module owns the data shape both writers read ({@link AlertTextFacts}), the
 * deterministic template ({@link renderAlertText}) used when no LLM is
 * configured or its answer fails {@link validateAlertText}, and that
 * validation. It never touches the network; `alert-text-writer.ts` calls the
 * LLM and falls back to the template.
 */

import type { AlertPayload, AlertSeverity } from './types'

import { spanText } from './digest'
import { thresholdParts, valueText } from './facts'
import { digestDashboardUrl, instancePrefix, metadataPairs } from './identity'

/** Most rule groups one message describes; the rest become "+N more". */
export const ALERT_TEXT_MAX_GROUPS = 4
/** Most host or object names shown per group before "+N more". */
export const ALERT_TEXT_MAX_NAMES = 3
/** Longest message, in lines. */
export const ALERT_TEXT_MAX_LINES = 6
/** Longest message, in characters. */
export const ALERT_TEXT_MAX_CHARS = 700

const NAME_MAX = 80
const DETAIL_MAX = 120
/** Longest "- " line of a multi-rule message. */
const LINE_MAX = 160

/** What happened to a group of findings since the last post. */
export type AlertChange = 'new' | 'worse' | 'open' | 'resolved'

/** Findings of one rule that changed the same way. Every string is data, never markup. */
export interface AlertTextGroup {
  change: AlertChange
  /** `recovery` for a resolved group. */
  severity: AlertSeverity
  title: string
  /** Findings in the group. */
  count: number
  /** Distinct host names (at most {@link ALERT_TEXT_MAX_NAMES}). */
  hosts: string[]
  /** Distinct hosts in the group. */
  hostTotal: number
  /** Affected objects of one host (at most {@link ALERT_TEXT_MAX_NAMES}); empty when unknown. */
  things: string[]
  /** Distinct affected objects in the group. */
  thingTotal: number
  /** Observed value, e.g. `4`; lone findings only. */
  value?: string
  /** Its thresholds, e.g. `warn 1, crit 3`. */
  limits?: string
  /** The previous value of a lone finding that is still open. */
  was?: string
  /** How long it has been open, or how long a resolved one fired: `3 h`. */
  duration?: string
}

/** Everything a writer may say about one update. */
export interface AlertTextFacts {
  /** `update` for a sweep's changes, `summary` for the daily list of open findings. */
  kind: 'update' | 'summary'
  /** Findings still open after the update, when known. */
  open?: number
  /** Findings per change, over every group, shown or not. */
  counts: Record<AlertChange, number>
  groups: AlertTextGroup[]
  /** Groups left out beyond {@link ALERT_TEXT_MAX_GROUPS}. */
  moreGroups: number
  /** Findings in {@link moreGroups}. */
  moreFindings: number
}

export interface AlertTextOptions {
  /** Findings still open after this update. */
  open?: number
  /** Build the daily summary instead of an update. */
  summary?: boolean
}

/** One line of plain text: no line breaks, pipes or markup marks, clipped. */
function oneLine(raw: string, max: number): string {
  const text = raw
    .replace(/[\r\n\t|*`]+/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim()
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`
}

function changeOf(p: AlertPayload): AlertChange {
  if (p.severity === 'recovery') return 'resolved'
  if (p.stillOpenMs !== undefined) return 'open'
  return p.escalated ? 'worse' : 'new'
}

/** Critical first, then warning, then resolved; first-seen order inside a rank. */
const GROUP_RANK: Record<AlertSeverity, number> = {
  critical: 0,
  warning: 1,
  recovery: 2,
}

function distinct(values: readonly string[]): string[] {
  return [...new Set(values.filter((v) => v !== ''))]
}

function durationFact(p: AlertPayload): string | undefined {
  if (p.severity === 'recovery') {
    return p.firedForMs !== undefined ? spanText(p.firedForMs) : undefined
  }
  return p.stillOpenMs !== undefined ? spanText(p.stillOpenMs) : undefined
}

function groupFacts(
  change: AlertChange,
  severity: AlertSeverity,
  list: readonly AlertPayload[]
): AlertTextGroup {
  const [first] = list
  const hosts = distinct(list.map((p) => oneLine(p.hostLabel, NAME_MAX)))
  const lone = list.length === 1
  const things = lone
    ? distinct([oneLine(first.label, DETAIL_MAX)]).filter(
        (t) => t !== oneLine(first.title, DETAIL_MAX)
      )
    : hosts.length === 1
      ? distinct(list.map((p) => oneLine(p.label, NAME_MAX)))
      : []
  const group: AlertTextGroup = {
    change,
    severity,
    title: oneLine(first.title, NAME_MAX),
    count: list.length,
    hosts: hosts.slice(0, ALERT_TEXT_MAX_NAMES),
    hostTotal: hosts.length,
    things: things.slice(0, ALERT_TEXT_MAX_NAMES),
    thingTotal: things.length,
  }
  if (lone) {
    if (first.value !== null && first.severity !== 'recovery') {
      group.value = valueText(first)
      const limits = thresholdParts(first).join(', ')
      if (limits !== '') group.limits = limits
    }
    if (
      change === 'open' &&
      typeof first.previousValue === 'number' &&
      Number.isFinite(first.previousValue)
    ) {
      group.was = String(first.previousValue)
    }
  }
  const duration = lone
    ? durationFact(first)
    : durationFact(
        // Oldest finding: the one that has been open (or fired) longest.
        [...list].sort(
          (a, b) =>
            (b.stillOpenMs ?? b.firedForMs ?? 0) -
            (a.stillOpenMs ?? a.firedForMs ?? 0)
        )[0]
      )
  if (duration !== undefined) group.duration = duration
  return group
}

/** Group payloads by (rule, change, severity) and order them by importance. */
export function alertTextFacts(
  payloads: readonly AlertPayload[],
  options: AlertTextOptions = {}
): AlertTextFacts {
  const buckets = new Map<
    string,
    { change: AlertChange; severity: AlertSeverity; list: AlertPayload[] }
  >()
  for (const p of payloads) {
    const change = changeOf(p)
    const key = [p.metric, change, p.severity].join('\u0000')
    const bucket = buckets.get(key)
    if (bucket) bucket.list.push(p)
    else buckets.set(key, { change, severity: p.severity, list: [p] })
  }
  const counts: Record<AlertChange, number> = {
    new: 0,
    worse: 0,
    open: 0,
    resolved: 0,
  }
  for (const b of buckets.values()) counts[b.change] += b.list.length
  const ordered = [...buckets.values()].sort(
    (a, b) => GROUP_RANK[a.severity] - GROUP_RANK[b.severity]
  )
  const shown = ordered.slice(0, ALERT_TEXT_MAX_GROUPS)
  const hidden = ordered.slice(ALERT_TEXT_MAX_GROUPS)
  return {
    kind: options.summary ? 'summary' : 'update',
    ...(options.open !== undefined && { open: options.open }),
    counts,
    groups: shown.map((b) => groupFacts(b.change, b.severity, b.list)),
    moreGroups: hidden.length,
    moreFindings: hidden.reduce((n, b) => n + b.list.length, 0),
  }
}

function listNames(names: readonly string[], total: number): string {
  const extra = total - names.length
  return extra > 0 ? `${names.join(', ')}, +${extra} more` : names.join(', ')
}

/** Where a group is, without the host when the headline already names it. */
function where(g: AlertTextGroup, hideHost: boolean): string {
  const hosts = listNames(g.hosts, g.hostTotal)
  const things = g.things.length ? listNames(g.things, g.thingTotal) : ''
  if (hideHost) return things ? `(${things})` : ''
  if (g.hostTotal === 1 && things) return `on ${hosts} (${things})`
  return hosts ? `on ${hosts}` : things
}

const LEAD: Record<AlertChange, (severity: AlertSeverity) => string> = {
  new: (s) => (s === 'critical' ? 'Critical:' : 'Warning:'),
  worse: () => 'Now critical:',
  open: (s) => (s === 'critical' ? 'Still critical:' : 'Still warning:'),
  resolved: () => 'Resolved:',
}

function sentence(g: AlertTextGroup, hideHost = false): string {
  const parts = [
    `${LEAD[g.change](g.severity)} ${g.title}`,
    where(g, hideHost),
  ].filter(Boolean)
  let line = parts.join(' ')
  if (g.count > 1) line += `, ${g.count} findings`
  if (g.value !== undefined) {
    line += `, value ${g.value}`
    if (g.was !== undefined) line += `, was ${g.was}`
    if (g.limits !== undefined) line += ` (${g.limits})`
  }
  if (g.duration !== undefined) {
    line +=
      g.change === 'resolved'
        ? `, after ${g.duration}`
        : `, open for ${g.duration}`
  }
  return `${line}.`
}

/** The one host every group is on, when there are several groups and they share it. */
function sharedHostOf(facts: AlertTextFacts): string | undefined {
  if (facts.groups.length < 2 || facts.moreGroups > 0) return undefined
  if (!facts.groups.every((g) => g.hostTotal === 1)) return undefined
  const hosts = new Set(facts.groups.map((g) => g.hosts[0]))
  return hosts.size === 1 ? [...hosts][0] : undefined
}

function headline(facts: AlertTextFacts, host: string | undefined): string {
  const on = host === undefined ? '' : ` on ${host}`
  const { counts } = facts
  if (facts.kind === 'summary') {
    return `Daily summary: ${counts.open} still open${on}.`
  }
  const parts: string[] = []
  if (counts.new > 0) parts.push(`${counts.new} new`)
  if (counts.worse > 0) parts.push(`${counts.worse} worse`)
  if (counts.resolved > 0) parts.push(`${counts.resolved} resolved`)
  const changed = counts.new + counts.worse + counts.open
  if (facts.open !== undefined && facts.open > changed) {
    parts.push(`${facts.open} open in total`)
  }
  if (parts.length === 0) parts.push(`${counts.open} still open`)
  if (parts.length === 1 && counts.new > 0) {
    parts[0] = `${counts.new} new alerts`
  }
  return `${parts.join(', ')}${on}.`
}

/**
 * The deterministic template. A single group is one sentence; several groups
 * get a one-line headline and one "- " line each. Resolved-only updates stay
 * one line.
 */
export function renderAlertText(facts: AlertTextFacts): string {
  const lone = facts.groups.length === 1 && facts.moreGroups === 0
  if (lone && facts.kind === 'update') {
    const [g] = facts.groups
    let line = sentence(g)
    if (g.change === 'resolved' && facts.open !== undefined) {
      line += facts.open === 0 ? ' All clear.' : ` ${facts.open} still open.`
    }
    return line
  }
  const host = sharedHostOf(facts)
  const lines = [
    headline(facts, host),
    ...facts.groups.map(
      (g) => `- ${oneLine(sentence(g, host !== undefined), LINE_MAX)}`
    ),
  ]
  if (facts.moreGroups > 0) {
    const f = facts.moreFindings
    const r = facts.moreGroups
    lines.push(
      `- +${f} more ${f === 1 ? 'finding' : 'findings'} in ${r} other ${r === 1 ? 'rule' : 'rules'}, see the dashboard.`
    )
  }
  return lines.join('\n')
}

/**
 * Put the deployment prefix before a message, then the operator's metadata
 * tags and the dashboard link on a last line each. All three come from the
 * payloads, never from a writer.
 */
export function frameAlertText(
  text: string,
  payloads: readonly AlertPayload[]
): string {
  const first = payloads[0] ?? {}
  const tags = metadataPairs(first).join(' ')
  const url = digestDashboardUrl(payloads)
  return [`${instancePrefix(first)}${text}`, tags, url]
    .filter(Boolean)
    .join('\n')
}

/** Numbers in a text, as written. */
function numbers(text: string): string[] {
  return text.match(/\d+(?:\.\d+)?/g) ?? []
}

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u

/**
 * Why a written message is not allowed, or `null` when it is fine. A message
 * must be short plain text, carry no markup, links, emoji or channel mentions,
 * and every number in it must come from {@link facts}.
 */
export function validateAlertText(
  text: string,
  facts: AlertTextFacts
): string | null {
  if (text.trim() === '') return 'empty'
  if (text.length > ALERT_TEXT_MAX_CHARS) return 'too long'
  if (text.split('\n').length > ALERT_TEXT_MAX_LINES) return 'too many lines'
  if (/[|*`<>]/.test(text)) return 'markup characters'
  if (/^\s*(#|>|\d+\.\s)/m.test(text)) return 'markdown block'
  if (/https?:\/\//i.test(text)) return 'link'
  if (/@(channel|here|everyone)\b/i.test(text)) return 'channel mention'
  if (EMOJI.test(text)) return 'emoji'
  const allowed = new Set(numbers(JSON.stringify(facts)))
  const unknown = numbers(text).find((n) => !allowed.has(n))
  if (unknown !== undefined) return `number ${unknown} not in the facts`
  return null
}
