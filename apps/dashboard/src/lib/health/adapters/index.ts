/**
 * Notification adapter registry.
 *
 * Re-exports every pure formatter and the shared types, plus a small registry
 * (`ADAPTERS`) and a `detectAdapter(url)` helper that picks the channel-specific
 * adapter for a webhook URL, falling back to the generic JSON adapter.
 *
 * PURE layer — no transport. A later dispatch slice consumes these to actually
 * send notifications.
 */

export type { DigestSummary } from './digest'
export type { DiscordWebhookBody } from './discord'
export type { EmailBody, EmailConfig, EmailProvider } from './email'
export type { GenericJsonBody, GenericJsonDigestBody } from './generic-json'
export type { GoogleChatWebhookBody } from './google-chat'
export type { HookshotWebhookBody } from './hookshot'
export type { MatrixMessageBody } from './matrix'
export type { MSTeamsWebhookBody } from './msteams'
export type { NtfyConfig, NtfyMessage } from './ntfy'
export type {
  OpsgenieConfig,
  OpsgenieCreateBody,
  OpsgeniePriority,
} from './opsgenie'
export type {
  PagerDutyConfig,
  PagerDutyEventBody,
  PagerDutySeverity,
} from './pagerduty'
export type {
  PushoverConfig,
  PushoverMessage,
  PushoverMessageBody,
} from './pushover'
export type { SlackWebhookBody } from './slack'
export type { TelegramConfig, TelegramSendMessageBody } from './telegram'
export type {
  AlertBlock,
  AlertContributor,
  AlertPayload,
  AlertSeverity,
  AlertUntrusted,
  NotificationAdapter,
  QueryContributor,
  TableContributor,
} from './types'

export {
  digestFindingLine,
  MAX_DIGEST_LINES,
  summarizeDigest,
} from './digest'
export { buildDiscordBody, discordAdapter } from './discord'
export { buildEmailBody, detectEmailProvider, emailAdapter } from './email'
export {
  buildGenericJsonBody,
  buildGenericJsonDigestBody,
  genericJsonAdapter,
} from './generic-json'
export { buildGoogleChatBody, googleChatAdapter } from './google-chat'
export {
  buildHookshotBody,
  buildHookshotDigestBody,
  hookshotAdapter,
} from './hookshot'
export {
  buildMatrixBody,
  buildMatrixDigestBody,
  escapeMatrixHtml,
  matrixAdapter,
} from './matrix'
export { buildMSTeamsBody, msTeamsAdapter } from './msteams'
export {
  buildNtfyHeaders,
  buildNtfyMessage,
  ntfyAdapter,
  sanitizeHeaderValue,
} from './ntfy'
export { buildOpsgenieBody, opsgenieAdapter, opsgenieAlias } from './opsgenie'
export {
  buildPagerDutyBody,
  pagerDutyAdapter,
  pagerDutyDedupKey,
} from './pagerduty'
export {
  buildPushoverBody,
  buildPushoverMessage,
  pushoverAdapter,
} from './pushover'
export {
  buildSlackBody,
  buildSlackBotDetails,
  buildSlackBotDigestDetails,
  buildSlackBotStandingParent,
  buildSlackDeltaBody,
  buildSlackDigestBody,
  slackAdapter,
} from './slack'
export {
  buildTelegramBody,
  buildTelegramDigestBody,
  buildTelegramDigestText,
  buildTelegramText,
  escapeMarkdownV2,
  telegramAdapter,
} from './telegram'
export {
  buildTwilioMessage,
  TWILIO_SMS_MAX_LENGTH,
  truncateSmsBody,
  twilioAdapter,
} from './twilio'

import type { AlertPayload, NotificationAdapter } from './types'

import { digestDeltaOf } from './digest'
import { buildDiscordBody, discordAdapter } from './discord'
import { emailAdapter } from './email'
import {
  buildGenericJsonDeltaBody,
  buildGenericJsonDigestBody,
  genericJsonAdapter,
} from './generic-json'
import { buildGoogleChatBody, googleChatAdapter } from './google-chat'
import { withDashboardLink } from './identity'
import { buildMSTeamsBody, msTeamsAdapter } from './msteams'
import { opsgenieAdapter } from './opsgenie'
import { pagerDutyAdapter } from './pagerduty'
import {
  buildSlackDeltaBody,
  buildSlackDigestBody,
  slackAdapter,
} from './slack'
import { telegramAdapter } from './telegram'

/**
 * Channel-specific adapters, in detection priority order, for
 * {@link detectAdapter}'s webhook-URL routing. `genericJsonAdapter` is
 * intentionally excluded here — it is the fallback returned by
 * {@link detectAdapter} when nothing else matches.
 *
 * `emailAdapter` is ALSO intentionally excluded: email is selected by env
 * config (`getServerEmailConfig`), not by detecting a webhook URL, so it is
 * dispatched explicitly rather than through this URL-based registry. This
 * keeps `detectAdapter`'s routing for existing http(s) webhook URLs provably
 * unaffected by the email adapter's existence.
 */
export const ADAPTERS: readonly NotificationAdapter[] = [
  telegramAdapter,
  slackAdapter,
  discordAdapter,
  msTeamsAdapter,
  googleChatAdapter,
  pagerDutyAdapter,
  opsgenieAdapter,
]

/** All adapters, including the generic-json fallback and email. */
export const ALL_ADAPTERS: readonly NotificationAdapter[] = [
  ...ADAPTERS,
  genericJsonAdapter,
  emailAdapter,
]

/**
 * Pick the adapter for a webhook URL. Returns the first channel-specific
 * adapter whose `detect(url)` matches, or the generic JSON adapter otherwise.
 */
export function detectAdapter(url: string): NotificationAdapter {
  for (const adapter of ADAPTERS) {
    if (adapter.detect?.(url)) return adapter
  }
  return genericJsonAdapter
}

/**
 * The concrete body to POST to a single webhook target, chosen by the target
 * URL's adapter. Shared by the server sweep ({@link file://../server-sweep.ts})
 * and the client "Send test" proxy path ({@link file://../alert-dispatcher.ts})
 * so both preview/deliver the same per-channel shape.
 */
export interface WebhookDispatchBody {
  /** Adapter id chosen for this URL (used for the per-channel audit label). */
  adapterId: string
  /**
   * Proxy provider hint. Set to the adapter id when `body` is a
   * provider-specific shape that must be forwarded verbatim (Discord embeds).
   * Undefined for the generic `{ text, content }` wrapper — the client then
   * posts the backward-compatible `{ url, text }` and the proxy builds the
   * wrapper itself.
   */
  provider?: string
  /** The JSON body to POST (the server sweep posts this object directly). */
  body: unknown
}

/**
 * Pick the per-URL webhook body for an alert. Discord targets get rich embeds
 * ({@link buildDiscordBody}); Microsoft Teams targets get an Adaptive Card
 * ({@link buildMSTeamsBody}); Google Chat targets get a cardsV2 card
 * ({@link buildGoogleChatBody}); Slack incoming webhooks get the caller's rich
 * blocks when provided (the native Slack app, server sweep only) and otherwise
 * the plain `{ text, content }` wrapper; every generic/unknown URL keeps the
 * exact original `{ text, content }` wrapper — zero behavior change. Pure: no
 * transport, so the URL → body-shape mapping is unit-testable per adapter.
 */
export function buildWebhookDispatchBody(params: {
  url: string
  /** Pre-rendered one-line summary (severity/recovery aware). */
  text: string
  payload: AlertPayload
  /** Slack rich blocks — server sweep only, when the Slack app is configured. */
  slackBlocks?: unknown[]
}): WebhookDispatchBody {
  const adapter = detectAdapter(params.url)

  if (adapter.id === 'discord') {
    return {
      adapterId: adapter.id,
      provider: 'discord',
      body: buildDiscordBody(params.payload),
    }
  }

  if (adapter.id === 'msteams') {
    return {
      adapterId: adapter.id,
      provider: 'msteams',
      body: buildMSTeamsBody(params.payload),
    }
  }

  if (adapter.id === 'google-chat') {
    return {
      adapterId: adapter.id,
      provider: 'google-chat',
      body: buildGoogleChatBody(params.payload),
    }
  }

  if (adapter.id === 'slack' && params.slackBlocks) {
    return {
      adapterId: adapter.id,
      body: {
        text: params.text,
        content: params.text,
        blocks: params.slackBlocks,
      },
    }
  }

  const text = withDashboardLink(params.text, params.payload)
  return {
    adapterId: adapter.id,
    body: { text, content: text },
  }
}

/**
 * Webhook adapters that support a rich MULTI-finding (digest) body (#2663).
 * Slack gets Block-Kit blocks; every other/unknown URL falls through to the
 * generic JSON digest. Discord / MS Teams / Google Chat are intentionally
 * absent — they keep today's sequential per-finding sends (the sweep never
 * routes them through {@link buildWebhookDigestDispatchBody}). Hookshot and
 * Matrix have no URL `detect`, so they are not listed here: they are grouped
 * per custom webhook target instead (see `groupableCustomFormat`).
 */
const DIGEST_WEBHOOK_ADAPTER_IDS: ReadonlySet<string> = new Set([
  'slack',
  'generic-json',
])

/**
 * True when a webhook URL's adapter can render a combined digest body. The
 * sweep uses this to decide which fanned-out targets participate in grouping
 * vs. dispatch inline unchanged.
 */
export function isDigestCapableWebhook(url: string): boolean {
  return DIGEST_WEBHOOK_ADAPTER_IDS.has(detectAdapter(url).id)
}

/**
 * Pick the per-URL webhook body for a GROUP of findings (#2663): Slack targets
 * get combined Block-Kit blocks, every other digest-capable URL gets the
 * generic JSON digest. Only ever called for URLs {@link isDigestCapableWebhook}
 * accepts. Pure — no transport.
 */
export function buildWebhookDigestDispatchBody(params: {
  url: string
  payloads: readonly AlertPayload[]
}): WebhookDispatchBody {
  const adapter = detectAdapter(params.url)
  if (adapter.id === 'slack') {
    return {
      adapterId: adapter.id,
      body: buildSlackDigestBody(params.payloads),
    }
  }
  return {
    adapterId: adapter.id,
    body: buildGenericJsonDigestBody(params.payloads),
  }
}

/**
 * Body for an update that only adds findings of already-open rules or only
 * resolves (#4246): one delta line instead of the full digest. Only called for
 * URLs {@link isDigestCapableWebhook} accepts. Pure — no transport.
 */
export function buildWebhookDeltaDispatchBody(params: {
  url: string
  payloads: readonly AlertPayload[]
  open: number
}): WebhookDispatchBody {
  const adapter = detectAdapter(params.url)
  const delta = digestDeltaOf(params.payloads, params.open)
  const first = params.payloads[0]
  return {
    adapterId: adapter.id,
    body:
      adapter.id === 'slack'
        ? buildSlackDeltaBody(delta, first)
        : buildGenericJsonDeltaBody(delta, first),
  }
}
