/**
 * Slack notification adapter (pure formatter).
 *
 * Builds an Incoming-Webhook payload using Block Kit blocks for the body plus a
 * colour-coded attachment (the classic left-border colour bar) keyed off
 * severity. The result is the JSON body POSTed to a Slack webhook URL; the URL
 * itself comes from caller configuration.
 */

import type { AlertPayload, AlertSeverity, NotificationAdapter } from './types'

import {
  DIGEST_GROUP_EXAMPLES,
  type DigestDelta,
  type DigestGroup,
  digestDeltaLine,
  groupDigest,
  incidentLine,
  sharesOneHost,
  spanText,
  summarizeDigest,
} from './digest'
import { thresholdParts, valueText } from './facts'
import {
  digestDashboardUrl,
  identityLine,
  instancePrefix,
  metadataPairs,
} from './identity'

/** Escape operator-controlled text before putting it in Slack mrkdwn. */
export function escapeSlackMrkdwn(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** Make a URL safe inside Slack's `<url>` link syntax: `<`, `>` and `|` would end or split the link. */
function slackLinkUrl(url: string): string {
  return escapeSlackMrkdwn(url.replace(/\|/g, '%7C'))
}

/** Slack Block Kit limits a grouped message must stay inside. */
export const SLACK_SECTION_TEXT_MAX = 3000
export const SLACK_BLOCKS_MAX = 50

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`
}

/** Severity → attachment colour (hex) and header emoji. */
const SEVERITY_STYLE: Record<AlertSeverity, { color: string; emoji: string }> =
  {
    critical: { color: '#dc2626', emoji: '🔴' },
    warning: { color: '#f59e0b', emoji: '🟠' },
    recovery: { color: '#16a34a', emoji: '🟢' },
  }

interface SlackTextObject {
  type: 'plain_text' | 'mrkdwn'
  text: string
  emoji?: boolean
}

interface SlackBlock {
  type: string
  text?: SlackTextObject
  fields?: SlackTextObject[]
  elements?: SlackTextObject[]
}

interface SlackAttachment {
  color: string
  blocks: SlackBlock[]
}

/** Slack Incoming Webhook body: summary text + colour attachment with blocks. */
export interface SlackWebhookBody {
  text: string
  /** Top-level blocks: the digest text. Single alerts use the attachment. */
  blocks?: SlackBlock[]
  attachments: SlackAttachment[]
}

function heading(severity: AlertSeverity): string {
  return severity === 'recovery' ? 'RESOLVED' : severity.toUpperCase()
}

/** Plain pieces of the compact line, in order; callers escape and join. */
function compactParts(
  payload: AlertPayload,
  withPrefix: boolean,
  withHost = true
): { lead: string; facts: string[] } {
  const thresholds = thresholdParts(payload)
  const value = thresholds.length
    ? `${valueText(payload)} (${thresholds.join(', ')})`
    : valueText(payload)
  const incident = incidentLine(payload)
  return {
    lead: `${withPrefix ? instancePrefix(payload) : ''}${payload.title}`,
    facts: [
      ...(withHost ? [payload.hostLabel] : []),
      value,
      ...(incident ? [incident] : []),
    ],
  }
}

/**
 * One compact mrkdwn line per alert (#4241), e.g.
 * `🔴 *CRITICAL*  Stuck Merges · node-2 · 4 (warn 1, crit 3) · <url|Open>`.
 * Host, value and thresholds appear once; the instance prefix only when set.
 */
export function slackCompactLine(
  payload: AlertPayload,
  options: { withPrefix?: boolean; withLink?: boolean; withHost?: boolean } = {}
): string {
  const { lead, facts } = compactParts(
    payload,
    options.withPrefix ?? true,
    options.withHost ?? true
  )
  const parts = [lead, ...facts].map(escapeSlackMrkdwn)
  if ((options.withLink ?? true) && payload.dashboardUrl) {
    parts.push(`<${slackLinkUrl(payload.dashboardUrl)}|Open>`)
  }
  const style = SEVERITY_STYLE[payload.severity]
  return `${style.emoji} *${heading(payload.severity)}*  ${parts.join(' · ')}`
}

/**
 * Build the Slack webhook body for a payload: one compact line beside the
 * severity colour bar, plus one small context line only when there are
 * runbooks or deployment metadata to show. The top-level `text` is the
 * plain-text notification fallback.
 */
export function buildSlackBody(payload: AlertPayload): SlackWebhookBody {
  const style = SEVERITY_STYLE[payload.severity]
  const { lead, facts } = compactParts(payload, true)
  const summary = escapeSlackMrkdwn(
    `${style.emoji} ${heading(payload.severity)}  ${[lead, ...facts].join(' · ')}`
  )

  const blocks: SlackBlock[] = [
    {
      type: 'section',
      text: { type: 'mrkdwn', text: slackCompactLine(payload) },
    },
  ]

  const links = [
    ...(payload.runbookUrls ?? []).map((u) => `<${slackLinkUrl(u)}|Runbook>`),
    ...(payload.actions ?? [])
      .filter((a) => a.kind === 'runbook' && a.url)
      .map(
        (a) =>
          `<${slackLinkUrl(a.url as string)}|${escapeSlackMrkdwn(a.label)}>`
      ),
  ]
  const context = [
    ...links,
    ...metadataPairs(payload).map(escapeSlackMrkdwn),
  ].join(' · ')
  if (context) {
    blocks.push({
      type: 'context',
      elements: [{ type: 'mrkdwn', text: context }],
    })
  }

  return {
    text: summary,
    attachments: [{ color: style.color, blocks }],
  }
}

/** Up to {@link DIGEST_GROUP_EXAMPLES} distinct names, then `+N`. */
function namesText(names: readonly string[]): string {
  const unique = [...new Set(names)]
  const shown = unique.slice(0, DIGEST_GROUP_EXAMPLES)
  const rest = unique.length - shown.length
  return rest > 0 ? [...shown, `+${rest}`].join(', ') : shown.join(', ')
}

/**
 * The Since part. A lone finding keeps its full incident line (`still open,
 * 3 h (88.5 -> 97.25)`, `fired for 3 h`); a group shows its oldest finding's
 * age. A finding with no timeline is new in this sweep.
 */
function sinceText(group: DigestGroup): string {
  if (group.payloads.length === 1) {
    return incidentLine(group.payloads[0]) || 'new'
  }
  const longest = (ms: (number | undefined)[]) =>
    Math.max(...ms.filter((m): m is number => m !== undefined))
  const open = longest(group.payloads.map((p) => p.stillOpenMs))
  if (Number.isFinite(open)) return spanText(open)
  const fired = longest(group.payloads.map((p) => p.firedForMs))
  return Number.isFinite(fired) ? `fired for ${spanText(fired)}` : 'new'
}

/** Plain parts of one digest line for a (rule, severity) group. */
export interface SlackDigestRow {
  severity: AlertSeverity
  /** Rule title, with `(N)` when the group has more than one finding. */
  problem: string
  where: string
  since: string
}

/** The parts of one digest line: Problem, Where, Since. */
export function slackDigestRow(
  group: DigestGroup,
  options: { withHost?: boolean } = {}
): SlackDigestRow {
  const count = group.payloads.length
  const where = namesText(group.payloads.map((p) => p.label))
  const hosts = options.withHost
    ? namesText(group.payloads.map((p) => p.hostLabel))
    : ''
  return {
    severity: group.severity,
    problem: count > 1 ? `${group.title} (${count})` : group.title,
    where: hosts ? `${where} · ${hosts}` : where,
    since: sinceText(group),
  }
}

/**
 * One mrkdwn line per group, laid out like {@link slackCompactLine}, e.g.
 * `🟠 *WARNING*  Disk usage (3) · node-1, node-2, +1 · 2 h`. Each part is
 * clipped before escaping so a long name never cuts an entity in half.
 */
function slackDigestLine(row: SlackDigestRow): string {
  const emoji = SEVERITY_STYLE[row.severity].emoji
  const parts = [
    clip(row.problem, 150),
    clip(row.where, 200),
    clip(row.since, 80),
  ]
    .filter(Boolean)
    .map(escapeSlackMrkdwn)
  return `${emoji} *${heading(row.severity)}*  ${parts.join(' · ')}`
}

/** Most runbook links the digest footer shows. */
const DIGEST_FOOTER_RUNBOOKS = 3

/** `2026-07-18 04:20 UTC` from an ISO timestamp, or the input when unparsable. */
function utcMinute(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

/**
 * The digest footer: one small gray `context` line with the dashboard link,
 * up to {@link DIGEST_FOOTER_RUNBOOKS} distinct runbooks, the deployment
 * identity and the sweep time. Links come only from the payloads.
 */
function slackDigestFooter(payloads: readonly AlertPayload[]): string {
  const parts: string[] = []
  const dashboardUrl = digestDashboardUrl(payloads)
  if (dashboardUrl) {
    parts.push(`<${slackLinkUrl(dashboardUrl)}|Open dashboard>`)
  }
  const runbooks = new Map<string, string>()
  for (const p of payloads) {
    for (const url of p.runbookUrls ?? []) {
      if (!runbooks.has(url)) runbooks.set(url, 'Runbook')
    }
    for (const a of p.actions ?? []) {
      if (a.kind === 'runbook' && a.url && !runbooks.has(a.url)) {
        runbooks.set(a.url, a.label)
      }
    }
  }
  for (const [url, label] of [...runbooks].slice(0, DIGEST_FOOTER_RUNBOOKS)) {
    parts.push(`<${slackLinkUrl(url)}|${escapeSlackMrkdwn(label)}>`)
  }
  const first = payloads[0]
  const identity = first ? identityLine(first) : ''
  if (identity) parts.push(escapeSlackMrkdwn(identity))
  const latest = payloads
    .map((p) => p.timestamp)
    .sort()
    .at(-1)
  if (latest) parts.push(escapeSlackMrkdwn(utcMinute(latest)))
  return parts.join(' · ')
}

/**
 * Most digest bullets the webhook body shows. An incoming webhook cannot post
 * a thread reply, so the body stays short: a summary, a few bullets, "+N more"
 * and a link to the dashboard for the rest.
 */
export const SLACK_WEBHOOK_DIGEST_BULLETS = 5

/**
 * Build ONE Slack Incoming-Webhook body for a group of findings bound for the
 * same channel (feat #2663). It stays short and Slack-native: one `section`
 * with a bold summary line and up to {@link SLACK_WEBHOOK_DIGEST_BULLETS}
 * bullets (one per rule and severity), a final "+N more" bullet when groups
 * were left out, and a small gray `context` footer with the dashboard link,
 * runbooks and metadata. The top-level `text` is the notification fallback.
 * Pure — no transport.
 */
export function buildSlackDigestBody(
  payloads: readonly AlertPayload[]
): SlackWebhookBody {
  const digest = summarizeDigest(payloads)
  const style = SEVERITY_STYLE[digest.topSeverity]
  const summary = `Health digest: ${escapeSlackMrkdwn(digest.summaryLine)} (${digest.total} alerts)`

  const groups = groupDigest(payloads)
  const shown = groups.slice(0, SLACK_WEBHOOK_DIGEST_BULLETS)
  const withHost = !sharesOneHost(payloads)
  const lines = [
    `${style.emoji} *${escapeSlackMrkdwn(clip(digest.summaryLine, 200))}*`,
    ...shown.map(
      (g) => `• ${slackDigestLine(slackDigestRow(g, { withHost }))}`
    ),
  ]
  const hidden = groups
    .slice(SLACK_WEBHOOK_DIGEST_BULLETS)
    .reduce((n, g) => n + g.payloads.length, 0)
  if (hidden > 0) lines.push(`• _+${hidden} more_`)

  const blocks: SlackBlock[] = [
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: clip(lines.join('\n'), SLACK_SECTION_TEXT_MAX),
      },
    },
  ]

  const footer = slackDigestFooter(payloads)
  if (footer) {
    blocks.push({
      type: 'context',
      elements: [{ type: 'mrkdwn', text: footer }],
    })
  }

  return { text: summary, blocks, attachments: [] }
}

/** Slack body for a sweep that only added to open rules or only resolved: one line (#4246). */
export function buildSlackDeltaBody(
  delta: DigestDelta,
  payload: Partial<AlertPayload> = {}
): SlackWebhookBody {
  const line = digestDeltaLine(delta, payload)
  return {
    text: escapeSlackMrkdwn(line),
    attachments: [],
  }
}

// --- Bot delivery (#4241): parent line + thread details ---------------------

/** A `chat.postMessage` / `chat.update` body (channel and ts added by the caller). */
export interface SlackBotMessage {
  text?: string
  blocks?: unknown[]
  attachments?: { color: string; fallback: string; blocks: SlackBlock[] }[]
}

/** Open findings by severity: what the standing message shows. */
export interface SlackOpenCounts {
  critical: number
  warning: number
}

/**
 * The standing message (#4246): one colour-barred line with today's open
 * counts, edited in place each sweep. With nothing open it reads `✅ All
 * clear`, green. No top-level `text`: Slack would repeat it above the
 * attachment, so the attachment `fallback` is the notification text.
 */
export function buildSlackBotStandingParent(
  counts: SlackOpenCounts
): SlackBotMessage {
  const open = counts.critical + counts.warning
  if (open === 0) {
    return {
      attachments: [
        {
          color: SEVERITY_STYLE.recovery.color,
          fallback: '✅ All clear: no open alerts',
          blocks: [
            {
              type: 'section',
              text: { type: 'mrkdwn', text: '✅ *All clear* · no open alerts' },
            },
          ],
        },
      ],
    }
  }
  const top: AlertSeverity = counts.critical > 0 ? 'critical' : 'warning'
  const parts = [
    counts.critical > 0 ? `${counts.critical} critical` : '',
    counts.warning > 0 ? `${counts.warning} warning` : '',
  ].filter(Boolean)
  const style = SEVERITY_STYLE[top]
  return {
    attachments: [
      {
        color: style.color,
        fallback: `${style.emoji} ${open} open: ${parts.join(', ')}`,
        blocks: [
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `${style.emoji} *${open} open* · ${parts.join(' · ')}`,
            },
          },
        ],
      },
    ],
  }
}

/**
 * The thread reply with the details the parent leaves out: host, metric,
 * value and thresholds, detail, status, runbooks, diagnostics, identity.
 * `extraBlocks` (the ack button) are appended before the timestamp.
 */
export function buildSlackBotDetails(
  payload: AlertPayload,
  extraBlocks: readonly unknown[] = []
): SlackBotMessage {
  const thresholds = thresholdParts(payload)
  const field = (label: string, value: string) => ({
    type: 'mrkdwn' as const,
    text: clip(`*${label}:*\n${escapeSlackMrkdwn(value)}`, 2000),
  })
  const blocks: unknown[] = [
    {
      type: 'section',
      fields: [
        field('Host', `${payload.hostLabel} (id ${payload.hostId})`),
        field('Metric', payload.metric),
        field(
          'Value',
          thresholds.length
            ? `${valueText(payload)} (${thresholds.join(', ')})`
            : valueText(payload)
        ),
        field('Detail', payload.label),
      ],
    },
  ]
  const status = incidentLine(payload)
  if (status) {
    blocks.push({
      type: 'context',
      elements: [
        { type: 'mrkdwn', text: `*Status:* ${escapeSlackMrkdwn(status)}` },
      ],
    })
  }
  const runbooks = [
    ...(payload.runbookUrls ?? []).map((u) => `<${slackLinkUrl(u)}|Runbook>`),
    ...(payload.actions ?? [])
      .filter((a) => a.kind === 'runbook' && a.url)
      .map(
        (a) =>
          `<${slackLinkUrl(a.url as string)}|${escapeSlackMrkdwn(a.label)}>`
      ),
  ]
  if (runbooks.length) {
    blocks.push({
      type: 'context',
      elements: [{ type: 'mrkdwn', text: runbooks.join(' · ') }],
    })
  }
  const diagnostics = (payload.actions ?? [])
    .filter((a) => a.kind === 'diagnostic')
    .map((a) => escapeSlackMrkdwn(a.label))
  if (diagnostics.length) {
    blocks.push({
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: `*Diagnostics in the dashboard:* ${diagnostics.join(' · ')}`,
        },
      ],
    })
  }
  const identity = identityLine(payload)
  if (identity) {
    blocks.push({
      type: 'context',
      elements: [{ type: 'mrkdwn', text: escapeSlackMrkdwn(identity) }],
    })
  }
  blocks.push(...extraBlocks)
  blocks.push({
    type: 'context',
    elements: [{ type: 'mrkdwn', text: escapeSlackMrkdwn(payload.timestamp) }],
  })
  return {
    text: `Details: ${payload.title} on ${payload.hostLabel}`,
    blocks,
  }
}

/** Most rule groups one thread reply shows: 3 blocks each, under Slack's 50. */
export const SLACK_BOT_DETAIL_GROUPS = 12
/** Most affected objects listed per rule group before "+N more". */
export const SLACK_BOT_DETAIL_OBJECTS = 8

/** `value (warn 1, crit 3)`, or just the value when no threshold is set. */
function valueVsThreshold(payload: AlertPayload): string {
  const thresholds = thresholdParts(payload)
  return thresholds.length
    ? `${valueText(payload)} (${thresholds.join(', ')})`
    : valueText(payload)
}

/** Runbook links of one group's findings, distinct by URL. */
function groupRunbooks(group: DigestGroup): string[] {
  const links = new Map<string, string>()
  for (const p of group.payloads) {
    for (const url of p.runbookUrls ?? []) {
      if (!links.has(url)) links.set(url, 'Runbook')
    }
    for (const a of p.actions ?? []) {
      if (a.kind === 'runbook' && a.url && !links.has(a.url)) {
        links.set(a.url, a.label)
      }
    }
  }
  return [...links].map(
    ([url, label]) => `<${slackLinkUrl(url)}|${escapeSlackMrkdwn(label)}>`
  )
}

/**
 * The thread reply for a sweep that changed several findings: the detail the
 * short standing message leaves out. Per rule and severity it posts a
 * `section` with a bold title and fields (host, value against threshold,
 * since), a `section` with the affected objects as bullets, and a `context`
 * line with the metric id and runbooks. No tables or aligned columns. Ends
 * with the same footer as the webhook digest.
 */
export function buildSlackBotDigestDetails(
  payloads: readonly AlertPayload[]
): SlackBotMessage {
  const digest = summarizeDigest(payloads)
  const style = SEVERITY_STYLE[digest.topSeverity]
  const field = (label: string, value: string) => ({
    type: 'mrkdwn' as const,
    text: clip(`*${label}:*\n${escapeSlackMrkdwn(value)}`, 2000),
  })

  const groups = groupDigest(payloads)
  const blocks: unknown[] = [
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `${style.emoji} *${escapeSlackMrkdwn(clip(digest.summaryLine, 200))}*`,
      },
    },
  ]
  for (const group of groups.slice(0, SLACK_BOT_DETAIL_GROUPS)) {
    const [first] = group.payloads
    const count = group.payloads.length
    const emoji = SEVERITY_STYLE[group.severity].emoji
    const title = count > 1 ? `${group.title} (${count})` : group.title
    const thresholds = thresholdParts(first)
    const fields = [
      field('Host', namesText(group.payloads.map((p) => p.hostLabel))),
      count === 1
        ? field('Value', valueVsThreshold(first))
        : field(
            'Threshold',
            thresholds.length ? thresholds.join(', ') : 'none'
          ),
      field('Since', sinceText(group)),
    ]
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `${emoji} *${escapeSlackMrkdwn(clip(title, 200))}*  _${heading(group.severity).toLowerCase()}_`,
      },
      fields,
    })

    const objects = group.payloads
      .slice(0, SLACK_BOT_DETAIL_OBJECTS)
      .map((p) => {
        const value =
          count > 1 ? ` · ${valueVsThreshold(p).split(' (')[0]}` : ''
        return `• ${escapeSlackMrkdwn(clip(p.label, 200))}${escapeSlackMrkdwn(value)}`
      })
    if (count > SLACK_BOT_DETAIL_OBJECTS) {
      objects.push(`• _+${count - SLACK_BOT_DETAIL_OBJECTS} more_`)
    }
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: clip(objects.join('\n'), SLACK_SECTION_TEXT_MAX),
      },
    })

    const context = [
      `\`${group.metric.replace(/[^\w.:-]/g, '_')}\``,
      ...groupRunbooks(group),
    ].join(' · ')
    blocks.push({
      type: 'context',
      elements: [{ type: 'mrkdwn', text: context }],
    })
  }
  const hiddenGroups = groups.length - SLACK_BOT_DETAIL_GROUPS
  if (hiddenGroups > 0) {
    blocks.push({
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: `_+${hiddenGroups} more rules, see the dashboard_`,
        },
      ],
    })
  }
  const footer = slackDigestFooter(payloads)
  if (footer) {
    blocks.push({
      type: 'context',
      elements: [{ type: 'mrkdwn', text: footer }],
    })
  }
  return {
    text: `Details: ${escapeSlackMrkdwn(digest.summaryLine)}`,
    blocks,
  }
}

/** Slack adapter. `buildBody` returns the Incoming Webhook JSON body. */
export const slackAdapter: NotificationAdapter = {
  id: 'slack',
  detect: (url: string) => /(?:^|\/\/)hooks\.slack\.com\//i.test(url),
  buildBody: (payload: AlertPayload) => buildSlackBody(payload),
}
