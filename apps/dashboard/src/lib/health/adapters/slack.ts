/**
 * Slack notification adapter (pure formatter).
 *
 * Every Slack message is short plain text: no Block Kit, tables, buttons,
 * attachments or emoji. The body is the JSON POSTed to an incoming webhook (or
 * sent through `chat.postMessage`); the text itself comes from
 * {@link renderAlertText}, or from the LLM writer when one is configured (see
 * `alert-text-writer.ts`). `mrkdwn: false` tells Slack not to format it.
 */

import type { AlertPayload, NotificationAdapter } from './types'

import { alertTextFacts, frameAlertText, renderAlertText } from './alert-text'

/** Escape operator-controlled text before putting it in a Slack message. */
export function escapeSlackMrkdwn(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/** Slack Incoming Webhook body: one plain text message. */
export interface SlackWebhookBody {
  text: string
  mrkdwn: false
}

/** Wrap finished plain text (escaped here) in a Slack body. */
export function slackTextBody(text: string): SlackWebhookBody {
  return { text: escapeSlackMrkdwn(text), mrkdwn: false }
}

/** Slack body for one finding. */
export function buildSlackBody(payload: AlertPayload): SlackWebhookBody {
  return buildSlackDigestBody([payload])
}

/** Slack body for a group of findings bound for one channel (template text). */
export function buildSlackDigestBody(
  payloads: readonly AlertPayload[]
): SlackWebhookBody {
  return slackTextBody(
    frameAlertText(renderAlertText(alertTextFacts(payloads)), payloads)
  )
}

/** A `chat.postMessage` / `chat.update` body (channel is added by the caller). */
export interface SlackBotMessage {
  text: string
  mrkdwn: false
  thread_ts?: string
  /** Also show a thread reply in the channel. */
  reply_broadcast?: boolean
}

/** Open findings by severity: what the standing message shows. */
export interface SlackOpenCounts {
  critical: number
  warning: number
}

/**
 * The standing message: one plain line with today's open counts, edited in
 * place each sweep, `Nothing is open.` when all is well.
 */
export function buildSlackBotStandingParent(
  counts: SlackOpenCounts
): SlackBotMessage {
  const open = counts.critical + counts.warning
  if (open === 0) return { text: 'Nothing is open.', mrkdwn: false }
  const parts = [
    counts.critical > 0 ? `${counts.critical} critical` : '',
    counts.warning > 0 ? `${counts.warning} warning` : '',
  ].filter(Boolean)
  return { text: `${open} open: ${parts.join(', ')}.`, mrkdwn: false }
}

/** Slack adapter. `buildBody` returns the Incoming Webhook JSON body. */
export const slackAdapter: NotificationAdapter = {
  id: 'slack',
  detect: (url: string) => /(?:^|\/\/)hooks\.slack\.com\//i.test(url),
  buildBody: (payload: AlertPayload) => buildSlackBody(payload),
}
