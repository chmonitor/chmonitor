/**
 * Multi-channel report delivery.
 *
 * Fans a built report out to the owner's already-configured alert channels
 * (`alert_channel_config` via `resolveServerChannels` — no separate recipient
 * list). Channel semantics:
 *
 * - email     → full self-contained HTML (the report is already email-safe)
 * - webhook   → `{ text, content }` markdown digest (Discord/generic); a Slack
 *               incoming-webhook URL gets a Block Kit payload instead
 * - telegram  → plain-text digest via Bot API `sendMessage` (no parse_mode,
 *               so no MarkdownV2 escaping pitfalls)
 * - ntfy      → plain-text digest with a `Title` header
 * - pushover  → plain-text digest via the Messages API
 *
 * Paging channels (Opsgenie, PagerDuty, Twilio) are deliberately excluded —
 * a scheduled digest is not an incident and must never page anyone.
 *
 * Every sender is best-effort with a 10s timeout and never throws; the result
 * maps channel → ok so callers can audit (`recordReportDelivery`).
 */

import type { WeeklyReport } from './weekly-report'

import { PERIOD_LABEL, reportWebhookBody } from './weekly-report'
import { warn } from '@chm/logger'
import { validateHostUrl } from '@/lib/browser-connections/host-url'
import { sanitizeHeaderValue } from '@/lib/health/adapters/ntfy'
import { sendAlertEmail } from '@/lib/health/email-transport'
import { PUSHOVER_MESSAGES_API_URL } from '@/lib/health/pushover-dispatch'
import { resolveServerChannels } from '@/lib/health/server-channel-resolve'
import { telegramSendMessageUrl } from '@/lib/health/telegram-dispatch'
import { fetchNoRedirect } from '@/lib/net/no-redirect-fetch'

/** Discord's `content` and Telegram's `text` both cap near 2000/4096 chars. */
const MAX_DIGEST_LENGTH = 1900
const FETCH_TIMEOUT_MS = 10_000

export type ReportChannel =
  | 'email'
  | 'webhook'
  | 'telegram'
  | 'ntfy'
  | 'pushover'

export interface ReportDeliveryResult {
  readonly channels: Partial<Record<ReportChannel, boolean>>
  readonly channelConfigured: boolean
  readonly delivered: boolean
}

function digestText(report: WeeklyReport): string {
  const md = report.markdown
  if (md.length <= MAX_DIGEST_LENGTH) return md
  return `${md.slice(0, MAX_DIGEST_LENGTH - 15)}\n…(truncated)`
}

function reportSubject(report: WeeklyReport): string {
  const s = report.summary
  return `${PERIOD_LABEL[s.period ?? 'weekly']} health report — ${s.hostLabel}`
}

async function timedPost(
  url: string,
  init: Omit<RequestInit, 'signal'>,
  followRedirects = false
): Promise<boolean> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    const request = { ...init, signal: controller.signal }
    // Only operator-configured targets may redirect; a saved URL was
    // validated as given and a hop could reach an unvalidated address.
    const res = followRedirects
      ? await fetch(url, request)
      : await fetchNoRedirect(url, request)
    return res.ok
  } catch {
    return false
  } finally {
    clearTimeout(timeout)
  }
}

/**
 * An operator-configured (`trusted`) URL is sent as is and may redirect, like
 * the sweep path's `postWebhookTarget`; a saved URL is re-checked against the
 * SSRF guard first and may not redirect.
 */
async function sendWebhook(
  url: string,
  report: WeeklyReport,
  trusted: boolean
): Promise<boolean> {
  const ssrfError = trusted ? null : await validateHostUrl(url)
  if (ssrfError) {
    warn(`[report-delivery] blocked SSRF-unsafe webhook URL: ${ssrfError}`)
    return false
  }
  return timedPost(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reportWebhookBody(url, report)),
    },
    trusted
  )
}

export interface ReportDeliveryOptions {
  readonly pdf?: Uint8Array
  readonly pdfFilename?: string
}

/**
 * Deliver a report to every non-paging channel the owner has configured.
 * Never throws; failures degrade to `ok: false` per channel.
 *
 * When `options.pdf` is provided it is attached to the email channel only;
 * the digest channels (webhook/telegram/ntfy/pushover) stay text.
 */
export async function deliverReport(
  ownerId: string,
  report: WeeklyReport,
  options: ReportDeliveryOptions = {}
): Promise<ReportDeliveryResult> {
  const resolved = await resolveServerChannels(ownerId)
  const settings = resolved.channelSettings
  const enabled = (channel: ReportChannel) =>
    settings[channel]?.enabled !== false

  const text = digestText(report)
  const subject = reportSubject(report)
  const channels: Partial<Record<ReportChannel, boolean>> = {}

  if (resolved.email && enabled('email')) {
    channels.email = await sendAlertEmail(resolved.email, {
      subject,
      html: report.html,
      text: report.markdown,
      attachments: options.pdf
        ? [
            {
              filename: options.pdfFilename ?? 'report.pdf',
              contentType: 'application/pdf',
              content: options.pdf,
            },
          ]
        : undefined,
    })
  }

  if (resolved.webhookUrl && enabled('webhook')) {
    channels.webhook = await sendWebhook(
      resolved.webhookUrl,
      report,
      resolved.webhookUrlTrusted === true
    )
  }

  if (resolved.telegram && enabled('telegram')) {
    channels.telegram = await timedPost(
      telegramSendMessageUrl(resolved.telegram.botToken),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: resolved.telegram.chatId,
          text,
          disable_web_page_preview: true,
        }),
      }
    )
  }

  if (resolved.ntfy && enabled('ntfy')) {
    const ntfyTrusted = resolved.ntfyTrusted === true
    const blocked = ntfyTrusted
      ? null
      : await validateHostUrl(resolved.ntfy.url)
    if (blocked) {
      warn(`[report-delivery] blocked SSRF-unsafe ntfy URL: ${blocked}`)
      channels.ntfy = false
    } else {
      channels.ntfy = await timedPost(
        resolved.ntfy.url,
        {
          method: 'POST',
          headers: {
            Title: sanitizeHeaderValue(subject),
            ...(resolved.ntfy.token
              ? { Authorization: `Bearer ${resolved.ntfy.token}` }
              : {}),
          },
          body: text,
        },
        ntfyTrusted
      )
    }
  }

  if (resolved.pushover && enabled('pushover')) {
    channels.pushover = await timedPost(PUSHOVER_MESSAGES_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: resolved.pushover.token,
        user: resolved.pushover.user,
        title: subject,
        message: text,
      }),
    })
  }

  const attempted = Object.values(channels)
  return {
    channels,
    channelConfigured: attempted.length > 0,
    delivered: attempted.some(Boolean),
  }
}

export function formatDeliveryStatus(result: ReportDeliveryResult): string {
  const parts = Object.entries(result.channels).map(
    ([channel, ok]) => `${channel}:${ok ? 'ok' : 'fail'}`
  )
  return parts.length > 0 ? parts.join(' ') : 'no-channels'
}
