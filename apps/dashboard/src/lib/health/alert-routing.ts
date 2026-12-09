/**
 * Per-rule / per-host alert routing (plans/30-per-rule-alert-routing.md).
 *
 * Today the health sweep (`server-sweep.ts`) posts every notifying finding to
 * one global webhook (`HEALTH_ALERT_WEBHOOK_URL`). This module lets an
 * operator define **routes** that match a rule id/type and/or host (glob or
 * `*`) to one or more channel webhook URLs, so different conditions can fan
 * out to different Slack/Discord/PagerDuty/etc destinations.
 *
 * Two layers, deliberately separated:
 *
 *   - PURE core ({@link matchRoutes} / {@link resolveTargets}) — no I/O, fully
 *     unit-testable, and the thing the sweep actually calls per finding.
 *   - D1-backed CRUD ({@link listRoutes} / {@link createRoute} /
 *     {@link deleteRoute}) — mirrors `insights/store/d1-store.ts` and
 *     `alert-history-store.ts`: best-effort, NEVER throws. A missing D1
 *     binding, an unmigrated table, or any other D1 error resolves to `[]` /
 *     `void` rather than throwing.
 *
 * Fail-open guarantee (self-hosted stays whole): {@link listRoutes} degrading
 * to `[]` means {@link matchRoutes} also returns `[]`, so
 * {@link resolveTargets} falls back to the legacy global webhook URL —
 * TODAY'S BEHAVIOR EXACTLY for deployments that never configure a route.
 */

import type { AlertSeverityFloor } from './alert-channel-settings'
import type {
  HealthDefinitionSource,
  Sourced,
  SourceLayer,
} from './declarative/merge'
import type { HealthSqlDb } from './sql-db'

import { mergeSources } from './declarative/merge'
import {
  isAllowedDeclaredUrl,
  readHealthConfigLayers,
  resolveSecretEnv,
  warnOnce,
} from './declarative/sources'
import { globToRegExp } from './glob'
import {
  isValidMatrixRoomId,
  parseMatrixHomeserverUrl,
} from './matrix-dispatch'
import { PAGERDUTY_EVENTS_API_URL } from './pagerduty-config'
import { getHealthDb } from './resolve-store'
import { ErrorLogger } from '@chm/logger'
import { openSecret, sealSecret } from '@/lib/secrets/at-rest'
import { parseSlackChannelId } from '@/lib/slack/channel-id'

const COMPONENT = 'alert-routing'
const warn = (msg: string) =>
  ErrorLogger.logWarning(`[alert-routing] ${msg}`, { component: COMPONENT })

const TABLE = 'alert_routes'

/**
 * Route destination provider. `'webhook'` (default) fans out to
 * `channelUrl` exactly as plan 30 shipped — Slack/Discord/generic JSON.
 * `'pagerduty'` (plan 34) routes to a PagerDuty service's Events API v2
 * integration key (`routingKey`) instead, letting PagerDuty apply that
 * service's own escalation policy + on-call schedule. `'telegram'` (#2655)
 * routes to a Telegram chat via a bot token + chat id. `'ntfy'` (#2657)
 * routes to an ntfy topic URL (self-hostable) with an optional access token.
 * `'pushover'` (#2659) routes to a Pushover user/group via an application
 * token + user key. `'matrix'` routes to a Matrix room natively through the
 * Client-Server API with a homeserver URL, an access token, and a room id.
 */
export type AlertRouteProvider =
  | 'webhook'
  | 'pagerduty'
  | 'telegram'
  | 'ntfy'
  | 'pushover'
  | 'matrix'

/**
 * One webhook destination for a finding. `trusted` marks an operator-configured
 * URL (the env global webhook, or a routing.yaml route that already passed
 * `isAllowedDeclaredUrl`); every other URL was saved through the API and is
 * re-checked against the SSRF guard at send time.
 */
export interface WebhookTarget {
  url: string
  trusted: boolean
  /**
   * Slack channel id for bot delivery (#4241); only meaningful on a Slack
   * incoming-webhook URL. Absent = plain webhook post.
   */
  slackChannelId?: string
}

/** A route as listed for the sweep: carries its definition source when known. */
export type RoutedAlertRoute = AlertRoute & { source?: HealthDefinitionSource }

/** A configured alert route: match criteria → destination channel. */
export interface AlertRoute {
  id: string
  ownerId: string
  /** Rule id, rule type, or `*` (any rule). May be a glob, e.g. `disk-*`. */
  matchRule: string
  /** Host id, host name, or `*` (any host). May be a glob. */
  matchHost: string
  channelUrl: string
  enabled: boolean
  createdAt: number
  /** Destination provider; defaults to `'webhook'` for plan-30 rows. */
  provider: AlertRouteProvider
  /** Display label for a PagerDuty service (provider `'pagerduty'` only). */
  serviceName: string | null
  /** PagerDuty Events API v2 integration/routing key (provider `'pagerduty'` only). */
  routingKey: string | null
  /** Telegram Bot API token — a secret (provider `'telegram'` only). */
  telegramBotToken: string | null
  /** Telegram target chat id (provider `'telegram'` only). */
  telegramChatId: string | null
  /** ntfy topic URL (provider `'ntfy'` only). */
  ntfyUrl: string | null
  /** ntfy access token — a secret (provider `'ntfy'` only). */
  ntfyToken: string | null
  /** Pushover application API token — a secret (provider `'pushover'` only). */
  pushoverToken: string | null
  /** Pushover target user/group key (provider `'pushover'` only). */
  pushoverUser: string | null
  /** Matrix homeserver base URL (provider `'matrix'` only). */
  matrixHomeserverUrl: string | null
  /** Matrix access token — a secret (provider `'matrix'` only). */
  matrixAccessToken: string | null
  /** Matrix room id, `!…` (provider `'matrix'` only). */
  matrixRoomId: string | null
  /**
   * Slack channel id (`C…`/`G…`/`D…`) for bot delivery on a Slack webhook
   * route (#4241). Not a secret; `null` = webhook post only.
   */
  slackChannelId: string | null
  /**
   * Optional per-route severity floor (#2661). When set it beats the channel-
   * and global-level `minSeverity` for THIS route's finding (see
   * {@link resolveChannelDelivery}); `null` means the route inherits the
   * channel/global gate — the exact behaviour of every pre-#2661 row.
   */
  minSeverity: AlertSeverityFloor | null
}

interface D1AlertRouteRow {
  id: string
  owner_id: string
  match_rule: string
  match_host: string
  channel_url: string
  enabled: number
  created_at: number
  provider: string | null
  service_name: string | null
  routing_key: string | null
  telegram_bot_token: string | null
  telegram_chat_id: string | null
  ntfy_url: string | null
  ntfy_token: string | null
  pushover_token: string | null
  pushover_user: string | null
  matrix_homeserver_url: string | null
  matrix_access_token: string | null
  matrix_room_id: string | null
  slack_channel_id?: string | null
  min_severity: string | null
}

function getDb(): HealthSqlDb | null {
  return getHealthDb()
}

function rowToRoute(row: D1AlertRouteRow): AlertRoute {
  return {
    id: row.id,
    ownerId: row.owner_id,
    matchRule: row.match_rule,
    matchHost: row.match_host,
    channelUrl: row.channel_url,
    enabled: row.enabled === 1,
    createdAt: row.created_at,
    // Legacy plan-30 rows have no `provider` column value yet (pre-migration
    // fake D1s in tests, or a row inserted before 0016 ran) — default to the
    // webhook behavior they already have.
    provider:
      row.provider === 'pagerduty'
        ? 'pagerduty'
        : row.provider === 'telegram'
          ? 'telegram'
          : row.provider === 'ntfy'
            ? 'ntfy'
            : row.provider === 'pushover'
              ? 'pushover'
              : row.provider === 'matrix'
                ? 'matrix'
                : 'webhook',
    serviceName: row.service_name ?? null,
    routingKey: row.routing_key ?? null,
    telegramBotToken: row.telegram_bot_token ?? null,
    telegramChatId: row.telegram_chat_id ?? null,
    ntfyUrl: row.ntfy_url ?? null,
    ntfyToken: row.ntfy_token ?? null,
    pushoverToken: row.pushover_token ?? null,
    pushoverUser: row.pushover_user ?? null,
    matrixHomeserverUrl: row.matrix_homeserver_url ?? null,
    matrixAccessToken: row.matrix_access_token ?? null,
    matrixRoomId: row.matrix_room_id ?? null,
    slackChannelId: row.slack_channel_id ?? null,
    // Legacy rows (pre-0025, or fake D1s in tests) have no `min_severity` — a
    // null/unknown value inherits the channel/global gate, unchanged behavior.
    minSeverity:
      row.min_severity === 'warning' || row.min_severity === 'critical'
        ? row.min_severity
        : null,
  }
}

/**
 * Open a D1 row's sealed destination secrets. This is the read boundary the
 * dispatch path (`resolvePagerDutyTargets` / `resolveTelegramTargets` /
 * `resolveNtfyTargets` / `resolvePushoverTargets` / `resolveMatrixTargets`,
 * all pure and synchronous) receives its values from, so opening here keeps
 * them unchanged while the database stays ciphertext-only. Legacy plaintext
 * rows pass through `openSecret` unchanged.
 */
async function openRouteSecrets(route: AlertRoute): Promise<AlertRoute> {
  const open = async (value: string | null) =>
    value ? await openSecret(value) : null
  return {
    ...route,
    routingKey: await open(route.routingKey),
    telegramBotToken: await open(route.telegramBotToken),
    ntfyToken: await open(route.ntfyToken),
    pushoverToken: await open(route.pushoverToken),
    matrixAccessToken: await open(route.matrixAccessToken),
  }
}

/**
 * List every enabled+disabled route for an owner: the D1/Postgres rows merged
 * with the declarative `routing.yaml` / env layers (#3497) — union by `id`,
 * the DB row winning field by field. Best-effort: a missing or failing DB
 * contributes no rows, the declarative routes still come back — NEVER throws,
 * so a routing-table hiccup can never break the sweep or the routes UI.
 */
export async function listRoutes(
  ownerId: string
): Promise<Sourced<AlertRoute>[]> {
  const [rows, declared] = await Promise.all([
    listDbRoutes(ownerId),
    declarativeRoutes(ownerId),
  ])
  return mergeSources(
    [...declared, { source: 'd1', entries: rows }],
    (route) => route.id,
    'union'
  )
}

/** The DB rows only — `[]` without a DB or on any store error. */
async function listDbRoutes(ownerId: string): Promise<AlertRoute[]> {
  try {
    const db = getDb()
    if (!db) return []

    const result = await db
      .prepare(
        `SELECT id, owner_id, match_rule, match_host, channel_url, enabled, created_at,
                provider, service_name, routing_key, telegram_bot_token, telegram_chat_id,
                ntfy_url, ntfy_token, pushover_token, pushover_user,
                matrix_homeserver_url, matrix_access_token, matrix_room_id, slack_channel_id,
                min_severity
         FROM ${TABLE}
         WHERE owner_id = ?1
         ORDER BY created_at DESC`
      )
      .bind(ownerId)
      .all<D1AlertRouteRow>()

    return await Promise.all(
      (result.results ?? []).map((row) => openRouteSecrets(rowToRoute(row)))
    )
  } catch (err) {
    warn(`failed to list routes for owner ${ownerId}: ${err}`)
    return []
  }
}

export interface CreateRouteInput {
  ownerId: string
  matchRule: string
  matchHost: string
  channelUrl: string
  enabled?: boolean
  /** Defaults to `'webhook'` — plan-30 behavior unchanged. */
  provider?: AlertRouteProvider
  /** Display label for a PagerDuty service (provider `'pagerduty'` only). */
  serviceName?: string | null
  /** PagerDuty Events API v2 integration/routing key (provider `'pagerduty'` only). */
  routingKey?: string | null
  /** Telegram Bot API token — a secret (provider `'telegram'` only). */
  telegramBotToken?: string | null
  /** Telegram target chat id (provider `'telegram'` only). */
  telegramChatId?: string | null
  /** ntfy topic URL (provider `'ntfy'` only). */
  ntfyUrl?: string | null
  /** ntfy access token — a secret (provider `'ntfy'` only). */
  ntfyToken?: string | null
  /** Pushover application API token — a secret (provider `'pushover'` only). */
  pushoverToken?: string | null
  /** Pushover target user/group key (provider `'pushover'` only). */
  pushoverUser?: string | null
  /** Matrix homeserver base URL (provider `'matrix'` only). */
  matrixHomeserverUrl?: string | null
  /** Matrix access token — a secret (provider `'matrix'` only). */
  matrixAccessToken?: string | null
  /** Matrix room id (provider `'matrix'` only). */
  matrixRoomId?: string | null
  /** Slack channel id for bot delivery (provider `'webhook'` only, #4241). */
  slackChannelId?: string | null
  /** Optional per-route severity floor (#2661); omit / `null` to inherit. */
  minSeverity?: AlertSeverityFloor | null
}

/**
 * Create a route. Best-effort — returns `null` on any store failure instead
 * of throwing, so a D1 hiccup surfaces as "nothing created" rather than a
 * 500 that could be mistaken for a partially-applied write.
 */
export async function createRoute(
  input: CreateRouteInput
): Promise<AlertRoute | null> {
  try {
    const db = getDb()
    if (!db) return null

    const route: AlertRoute = {
      id: crypto.randomUUID(),
      ownerId: input.ownerId,
      matchRule: input.matchRule.trim() || '*',
      matchHost: input.matchHost.trim() || '*',
      channelUrl: input.channelUrl.trim(),
      enabled: input.enabled ?? true,
      createdAt: Date.now(),
      provider: input.provider ?? 'webhook',
      serviceName: input.serviceName?.trim() || null,
      routingKey: input.routingKey?.trim() || null,
      telegramBotToken: input.telegramBotToken?.trim() || null,
      telegramChatId: input.telegramChatId?.trim() || null,
      ntfyUrl: input.ntfyUrl?.trim() || null,
      ntfyToken: input.ntfyToken?.trim() || null,
      pushoverToken: input.pushoverToken?.trim() || null,
      pushoverUser: input.pushoverUser?.trim() || null,
      matrixHomeserverUrl: input.matrixHomeserverUrl?.trim() || null,
      matrixAccessToken: input.matrixAccessToken?.trim() || null,
      matrixRoomId: input.matrixRoomId?.trim() || null,
      slackChannelId: input.slackChannelId?.trim() || null,
      minSeverity:
        input.minSeverity === 'warning' || input.minSeverity === 'critical'
          ? input.minSeverity
          : null,
    }

    // Destination secrets are sealed at rest; the in-memory `route` keeps the
    // plaintext for the (masked) create response, and `listRoutes` opens what
    // it reads back for dispatch.
    const stored: AlertRoute = {
      ...route,
      routingKey: route.routingKey ? await sealSecret(route.routingKey) : null,
      telegramBotToken: route.telegramBotToken
        ? await sealSecret(route.telegramBotToken)
        : null,
      ntfyToken: route.ntfyToken ? await sealSecret(route.ntfyToken) : null,
      pushoverToken: route.pushoverToken
        ? await sealSecret(route.pushoverToken)
        : null,
      matrixAccessToken: route.matrixAccessToken
        ? await sealSecret(route.matrixAccessToken)
        : null,
    }

    await db
      .prepare(
        `INSERT INTO ${TABLE}
           (id, owner_id, match_rule, match_host, channel_url, enabled, created_at,
            provider, service_name, routing_key, telegram_bot_token, telegram_chat_id,
            ntfy_url, ntfy_token, pushover_token, pushover_user,
            matrix_homeserver_url, matrix_access_token, matrix_room_id, min_severity,
            slack_channel_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21)`
      )
      .bind(
        stored.id,
        stored.ownerId,
        stored.matchRule,
        stored.matchHost,
        stored.channelUrl,
        stored.enabled ? 1 : 0,
        stored.createdAt,
        stored.provider,
        stored.serviceName,
        stored.routingKey,
        stored.telegramBotToken,
        stored.telegramChatId,
        stored.ntfyUrl,
        stored.ntfyToken,
        stored.pushoverToken,
        stored.pushoverUser,
        stored.matrixHomeserverUrl,
        stored.matrixAccessToken,
        stored.matrixRoomId,
        stored.minSeverity,
        stored.slackChannelId
      )
      .run()

    return route
  } catch (err) {
    warn(`failed to create route for owner ${input.ownerId}: ${err}`)
    return null
  }
}

/**
 * Delete a route, owner-scoped (a caller can never delete another owner's
 * route by guessing its id). Returns whether a row was actually removed.
 * Best-effort — returns `false` on any store failure instead of throwing.
 */
export async function deleteRoute(
  ownerId: string,
  id: string
): Promise<boolean> {
  try {
    const db = getDb()
    if (!db) return false

    const res = await db
      .prepare(`DELETE FROM ${TABLE} WHERE id = ?1 AND owner_id = ?2`)
      .bind(id, ownerId)
      .run()

    return (res.meta?.changes ?? 0) > 0
  } catch (err) {
    warn(`failed to delete route ${id} for owner ${ownerId}: ${err}`)
    return false
  }
}

// --- Pure matching core ------------------------------------------------------

/** `*` always matches; otherwise glob-match against every candidate value. */
function matchesPattern(
  pattern: string,
  candidates: readonly (string | undefined)[]
): boolean {
  if (pattern === '*') return true
  const re = globToRegExp(pattern)
  return candidates.some((c) => c !== undefined && re.test(c))
}

/** The finding attributes a route is matched against. */
export interface RouteMatchTarget {
  ruleId: string
  ruleType: string
  hostId: number
  hostName: string
}

/**
 * Optional matching controls (#2661). `accept` is an extra per-route predicate
 * applied ON TOP of the enabled + rule/host match — the sweep passes the shared
 * per-channel severity gate here so a route silenced for this finding's
 * severity simply is not "matched" (it produces no target AND stops suppressing
 * the legacy fallback, so a less-severe finding still reaches the catch-all).
 * Omitting it preserves the exact pre-#2661 matching behaviour.
 */
export interface RouteMatchOptions {
  accept?: (route: AlertRoute) => boolean
}

/**
 * Pure core: given the full route set and a finding's identity, return every
 * ENABLED route whose `matchRule` (against rule id OR type) and `matchHost`
 * (against host id OR name) both match — and that passes an optional
 * {@link RouteMatchOptions.accept} predicate. No I/O — fully unit-testable.
 */
export function matchRoutes<R extends AlertRoute>(
  routes: readonly R[],
  target: RouteMatchTarget,
  options?: RouteMatchOptions
): R[] {
  return routes.filter((route) => {
    if (!route.enabled) return false
    if (options?.accept && !options.accept(route)) return false
    if (!matchesPattern(route.matchRule, [target.ruleId, target.ruleType])) {
      return false
    }
    return matchesPattern(route.matchHost, [
      String(target.hostId),
      target.hostName,
    ])
  })
}

/**
 * Resolve the webhook targets a finding should be dispatched to: every matched
 * `'webhook'`-provider route's `channelUrl` (deduplicated), or `[legacy]`
 * when NO route matched at all (any provider) and a global URL is configured — preserving today's single-webhook behavior for
 * deployments that never configure a route. Returns `[]` when there is no
 * legacy URL configured, OR when a `'pagerduty'` route matched instead: an
 * explicit route (plan 30's precedent — "matched routes take precedence, the
 * legacy URL is a fallback only when nothing matches") always suppresses the
 * catch-all, even one belonging to the other provider — otherwise an
 * operator who explicitly routed a rule to PagerDuty would ALSO get paged on
 * the legacy Slack/Discord webhook for the same finding (plan 34).
 */
export function resolveTargets(
  routes: readonly RoutedAlertRoute[],
  target: RouteMatchTarget,
  legacy: WebhookTarget | null,
  options?: RouteMatchOptions
): WebhookTarget[] {
  const matched = matchRoutes(routes, target, options)
  // 'pagerduty' routes (plan 34) are dispatched separately by
  // {@link resolvePagerDutyTargets} with a PagerDuty-shaped body, never the
  // generic `{ text, content }` wrapper this path sends — but a pagerduty
  // match still counts toward "something matched" for the fallback decision
  // below.
  const webhookMatched = matched.filter((r) => r.provider === 'webhook')
  if (webhookMatched.length > 0) {
    const byUrl = new Map<string, WebhookTarget>()
    for (const r of webhookMatched) {
      const trusted = r.source === 'env' || r.source === 'file'
      const seen = byUrl.get(r.channelUrl)
      // The first route naming a Slack channel for this URL wins.
      const slackChannelId = seen?.slackChannelId ?? r.slackChannelId
      byUrl.set(r.channelUrl, {
        url: r.channelUrl,
        trusted: trusted || (seen?.trusted ?? false),
        ...(slackChannelId ? { slackChannelId } : {}),
      })
    }
    return [...byUrl.values()]
  }
  if (matched.length > 0) return []
  return legacy?.url ? [legacy] : []
}

/** One PagerDuty dispatch target: a service's display name + routing key. */
export interface PagerDutyTarget {
  serviceName: string
  routingKey: string
}

/**
 * Resolve the PagerDuty services a finding should page (plan 34 — extends
 * plan 30's routing model rather than a parallel one): every ENABLED,
 * matched route with `provider === 'pagerduty'` and a non-empty
 * `routingKey`, deduplicated by routing key. When NO route matched at all
 * (any provider), falls back to `[{ serviceName: 'default', routingKey:
 * envFallbackKey }]` when `envFallbackKey` is configured — preserving
 * today's single-integration-key behavior for deployments that never
 * configure a PagerDuty route. Returns `[]` when there is no env key
 * configured, OR when a `'webhook'` route matched instead — mirrors
 * {@link resolveTargets}'s cross-provider suppression: an operator who
 * explicitly routed a rule to Slack/Discord must not ALSO get it paged to
 * the env-configured PagerDuty service. Pure — no I/O.
 */
export function resolvePagerDutyTargets(
  routes: readonly AlertRoute[],
  target: RouteMatchTarget,
  envFallbackKey: string,
  options?: RouteMatchOptions
): PagerDutyTarget[] {
  const matched = matchRoutes(routes, target, options)
  const pagerDutyMatched = matched.filter(
    (r): r is AlertRoute & { routingKey: string } =>
      r.provider === 'pagerduty' && Boolean(r.routingKey)
  )

  if (pagerDutyMatched.length > 0) {
    const seen = new Set<string>()
    const out: PagerDutyTarget[] = []
    for (const r of pagerDutyMatched) {
      if (seen.has(r.routingKey)) continue
      seen.add(r.routingKey)
      out.push({
        serviceName: r.serviceName || 'PagerDuty',
        routingKey: r.routingKey,
      })
    }
    return out
  }

  if (matched.length > 0) return []

  return envFallbackKey
    ? [{ serviceName: 'default', routingKey: envFallbackKey }]
    : []
}

/** One Telegram dispatch target: a bot token + the chat id to send to. */
export interface TelegramTarget {
  botToken: string
  chatId: string
}

/**
 * Resolve the Telegram chats a finding should message (#2655 — extends the
 * plan-30/34 routing model, mirroring {@link resolvePagerDutyTargets}): every
 * ENABLED, matched route with `provider === 'telegram'` that carries both a
 * bot token and a chat id, deduplicated by `botToken:chatId`. When NO route
 * matched at all (any provider), falls back to `[envFallback]` when the
 * env-configured global Telegram config is present — preserving the
 * single-destination behavior for deployments that never configure a route.
 * Returns `[]` when there is no env fallback, OR when a route of a different
 * provider matched instead — the same cross-provider suppression
 * {@link resolveTargets} / {@link resolvePagerDutyTargets} apply, so an
 * operator who explicitly routed a rule to Slack/PagerDuty is not ALSO
 * messaged on the env-configured Telegram chat. Pure — no I/O.
 */
export function resolveTelegramTargets(
  routes: readonly AlertRoute[],
  target: RouteMatchTarget,
  envFallback: TelegramTarget | null,
  options?: RouteMatchOptions
): TelegramTarget[] {
  const matched = matchRoutes(routes, target, options)
  const telegramMatched = matched.filter(
    (
      r
    ): r is AlertRoute & { telegramBotToken: string; telegramChatId: string } =>
      r.provider === 'telegram' &&
      Boolean(r.telegramBotToken) &&
      Boolean(r.telegramChatId)
  )

  if (telegramMatched.length > 0) {
    const seen = new Set<string>()
    const out: TelegramTarget[] = []
    for (const r of telegramMatched) {
      const key = `${r.telegramBotToken}:${r.telegramChatId}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ botToken: r.telegramBotToken, chatId: r.telegramChatId })
    }
    return out
  }

  if (matched.length > 0) return []

  return envFallback ? [envFallback] : []
}

/** One ntfy dispatch target: a topic URL + an optional access token. */
export interface NtfyTarget {
  url: string
  token?: string
}

/**
 * Resolve the ntfy topics a finding should publish to (#2657 — extends the
 * plan-30/34 routing model, mirroring {@link resolveTelegramTargets}): every
 * ENABLED, matched route with `provider === 'ntfy'` that carries a topic URL,
 * deduplicated by `url`. When NO route matched at all (any provider), falls
 * back to `[envFallback]` when the env-configured global ntfy config is present
 * — preserving the single-destination behavior for deployments that never
 * configure a route. Returns `[]` when there is no env fallback, OR when a
 * route of a different provider matched instead — the same cross-provider
 * suppression {@link resolveTargets} / {@link resolvePagerDutyTargets} /
 * {@link resolveTelegramTargets} apply, so an operator who explicitly routed a
 * rule elsewhere is not ALSO published to the env-configured ntfy topic. Pure
 * — no I/O.
 */
export function resolveNtfyTargets(
  routes: readonly AlertRoute[],
  target: RouteMatchTarget,
  envFallback: NtfyTarget | null,
  options?: RouteMatchOptions
): NtfyTarget[] {
  const matched = matchRoutes(routes, target, options)
  const ntfyMatched = matched.filter(
    (r): r is AlertRoute & { ntfyUrl: string } =>
      r.provider === 'ntfy' && Boolean(r.ntfyUrl)
  )

  if (ntfyMatched.length > 0) {
    const seen = new Set<string>()
    const out: NtfyTarget[] = []
    for (const r of ntfyMatched) {
      if (seen.has(r.ntfyUrl)) continue
      seen.add(r.ntfyUrl)
      out.push(
        r.ntfyToken
          ? { url: r.ntfyUrl, token: r.ntfyToken }
          : { url: r.ntfyUrl }
      )
    }
    return out
  }

  if (matched.length > 0) return []

  return envFallback ? [envFallback] : []
}

/** One Pushover dispatch target: an application token + the user/group key. */
export interface PushoverTarget {
  token: string
  user: string
}

/**
 * Resolve the Pushover recipients a finding should notify (#2659 — extends
 * the plan-30/34 routing model, mirroring {@link resolveTelegramTargets}):
 * every ENABLED, matched route with `provider === 'pushover'` that carries
 * both an application token and a user/group key, deduplicated by
 * `token:user`. When NO route matched at all (any provider), falls back to
 * `[envFallback]` when the env-configured global Pushover config is present —
 * preserving the single-destination behavior for deployments that never
 * configure a route. Returns `[]` when there is no env fallback, OR when a
 * route of a different provider matched instead — the same cross-provider
 * suppression {@link resolveTargets} / {@link resolvePagerDutyTargets} /
 * {@link resolveTelegramTargets} / {@link resolveNtfyTargets} apply, so an
 * operator who explicitly routed a rule elsewhere is not ALSO notified on the
 * env-configured Pushover recipient. Pure — no I/O.
 */
export function resolvePushoverTargets(
  routes: readonly AlertRoute[],
  target: RouteMatchTarget,
  envFallback: PushoverTarget | null,
  options?: RouteMatchOptions
): PushoverTarget[] {
  const matched = matchRoutes(routes, target, options)
  const pushoverMatched = matched.filter(
    (r): r is AlertRoute & { pushoverToken: string; pushoverUser: string } =>
      r.provider === 'pushover' &&
      Boolean(r.pushoverToken) &&
      Boolean(r.pushoverUser)
  )

  if (pushoverMatched.length > 0) {
    const seen = new Set<string>()
    const out: PushoverTarget[] = []
    for (const r of pushoverMatched) {
      const key = `${r.pushoverToken}:${r.pushoverUser}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ token: r.pushoverToken, user: r.pushoverUser })
    }
    return out
  }

  if (matched.length > 0) return []

  return envFallback ? [envFallback] : []
}

/** One Matrix dispatch target: homeserver, access token, room id. */
export interface MatrixTarget {
  homeserverUrl: string
  accessToken: string
  roomId: string
}

/**
 * Resolve the Matrix rooms a finding should message: every enabled, matched
 * `'matrix'` route with all three fields, deduplicated by
 * homeserver + room + token. Falls back to `[envFallback]` only when no route
 * of any provider matched — the same cross-provider suppression as
 * {@link resolveNtfyTargets}. Pure — no I/O.
 */
export function resolveMatrixTargets(
  routes: readonly AlertRoute[],
  target: RouteMatchTarget,
  envFallback: MatrixTarget | null,
  options?: RouteMatchOptions
): MatrixTarget[] {
  const matched = matchRoutes(routes, target, options)
  const matrixMatched = matched.filter(
    (
      r
    ): r is AlertRoute & {
      matrixHomeserverUrl: string
      matrixAccessToken: string
      matrixRoomId: string
    } =>
      r.provider === 'matrix' &&
      Boolean(r.matrixHomeserverUrl) &&
      Boolean(r.matrixAccessToken) &&
      Boolean(r.matrixRoomId)
  )

  if (matrixMatched.length > 0) {
    const seen = new Set<string>()
    const out: MatrixTarget[] = []
    for (const r of matrixMatched) {
      const key = `${r.matrixHomeserverUrl}\u0000${r.matrixRoomId}\u0000${r.matrixAccessToken}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push({
        homeserverUrl: r.matrixHomeserverUrl,
        accessToken: r.matrixAccessToken,
        roomId: r.matrixRoomId,
      })
    }
    return out
  }

  if (matched.length > 0) return []

  return envFallback ? [envFallback] : []
}

// ---------------------------------------------------------------------------
// Declarative reader: Alert routes — merge key `id`
// ---------------------------------------------------------------------------

async function declarativeRoutes(
  ownerId: string
): Promise<SourceLayer<AlertRoute>[]> {
  const out: SourceLayer<AlertRoute>[] = []
  for (const layer of await readHealthConfigLayers()) {
    const entries: AlertRoute[] = []
    for (const r of Object.values(layer.data.routes)) {
      const kind = 'route'
      const secret = r.secretEnv
        ? resolveSecretEnv(kind, r.id, r.secretEnv)
        : ''
      const base: AlertRoute = {
        id: r.id,
        ownerId,
        matchRule: r.matchRule,
        matchHost: r.matchHost,
        channelUrl: '',
        enabled: r.enabled,
        createdAt: 0,
        provider: r.provider,
        serviceName: null,
        routingKey: null,
        telegramBotToken: null,
        telegramChatId: null,
        ntfyUrl: null,
        ntfyToken: null,
        pushoverToken: null,
        pushoverUser: null,
        matrixHomeserverUrl: null,
        matrixAccessToken: null,
        matrixRoomId: null,
        slackChannelId: null,
        minSeverity: r.minSeverity,
      }
      const t = r.target
      let route: AlertRoute | null = null
      let warnedUrl = false
      const allowed = async (url: string) => {
        const ok = await isAllowedDeclaredUrl(kind, r.id, url)
        if (!ok) warnedUrl = true
        return ok
      }
      switch (r.provider) {
        case 'webhook': {
          // target.slackChannelId: optional Slack bot delivery (#4241).
          const slackChannelId = parseSlackChannelId(t.slackChannelId)
          if (slackChannelId === 'invalid') {
            warnOnce(
              `[health-config] Route "${r.id}": ignoring invalid target.slackChannelId (expected C…, G… or D…)`
            )
          }
          if (secret && (await allowed(secret))) {
            route = {
              ...base,
              channelUrl: secret,
              slackChannelId:
                slackChannelId === 'invalid' ? null : slackChannelId,
            }
          }
          break
        }
        case 'pagerduty':
          if (secret) {
            route = {
              ...base,
              channelUrl: PAGERDUTY_EVENTS_API_URL,
              routingKey: secret,
              serviceName: t.serviceName?.trim() || null,
            }
          }
          break
        case 'telegram':
          if (secret && t.chatId?.trim()) {
            route = {
              ...base,
              telegramBotToken: secret,
              telegramChatId: t.chatId.trim(),
            }
          }
          break
        case 'ntfy': {
          const url = t.url?.trim() ?? ''
          // The token is optional, but a declared-and-unset one skips the
          // route rather than silently sending unauthenticated.
          if (url && (!r.secretEnv || secret) && (await allowed(url))) {
            route = { ...base, ntfyUrl: url, ntfyToken: secret || null }
          }
          break
        }
        case 'pushover':
          if (secret && t.user?.trim()) {
            route = {
              ...base,
              pushoverToken: secret,
              pushoverUser: t.user.trim(),
            }
          }
          break
        case 'matrix': {
          // target.homeserverUrl + target.roomId; secretEnv holds the token.
          const homeserverUrl = parseMatrixHomeserverUrl(t.homeserverUrl ?? '')
          const roomId = t.roomId?.trim() ?? ''
          if (
            secret &&
            homeserverUrl &&
            isValidMatrixRoomId(roomId) &&
            (await allowed(homeserverUrl))
          ) {
            route = {
              ...base,
              matrixHomeserverUrl: homeserverUrl,
              matrixAccessToken: secret,
              matrixRoomId: roomId,
            }
          }
          break
        }
      }
      if (route) entries.push(route)
      else if (!warnedUrl && (!r.secretEnv || secret)) {
        // A missing secret or a rejected URL has already been reported.
        warnOnce(
          `[health-config] Skipping route "${r.id}": missing required ${r.provider} fields`
        )
      }
    }
    out.push({ source: layer.source, entries })
  }
  return out
}
