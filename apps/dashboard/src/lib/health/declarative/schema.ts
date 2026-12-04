/**
 * Declarative health config — schema types (#3496).
 *
 * One YAML file per concern under `CHM_HEALTH_CONFIG_DIRECTORY`:
 *
 *   alerts.yaml       custom rules (`id`) + threshold overrides (rule name)
 *                     + PeerDB mirror rules (`peerdbRules`, `id`)
 *                     + reminder pacing (`repeat`, single value)
 *                     + log alert levels (`logAlerts`, single value)
 *   routing.yaml      alert routes (`id`)
 *   channels.yaml     channel config (`channel`) + custom webhook targets (`id`)
 *   quiet-hours.yaml  quiet-hours windows (`id`)
 *   maintenance.yaml  maintenance windows (`id`)
 *   digest.yaml       digest settings (single value, key `__digest__`)
 *
 * Every keyed entry carries its merge key explicitly — the key is never
 * generated (see "The merge contract" in
 * docs/knowledge/metadata-db-optional-config.md). Unknown keys are rejected
 * (`z.strictObject`) so a typo is reported instead of silently ignored.
 *
 * Secrets never live in these files: a ConfigMap is not a Secret. Every
 * secret-bearing field is an env var NAME (`*Env`) that the merge layer
 * (#3497) resolves at read time, mirroring `HEALTH_ALERT_WEBHOOK_TARGETS`'s
 * `urlEnv` / `headersEnv` convention.
 */

import { z } from 'zod'

import type { CustomWebhookTarget } from '../custom-webhook-targets'

import { parseLogAlertLevel } from '../../alerting/log-alert-level'
import { ALERT_CONFIG_CHANNELS } from '../alert-config-channels'
import {
  CUSTOM_WEBHOOK_FORMATS,
  sanitizeCustomHeaders,
} from '../custom-webhook-targets'
import {
  customRuleInputSchema,
  METRIC_CATALOG,
  type MetricKey,
} from '../rule-builder-schema'
import {
  PEERDB_RULE_CHECKS,
  PEERDB_RULE_MATCH_KINDS,
  PEERDB_RULE_SEVERITIES,
  peerDBRuleFieldsSchema,
} from '@/lib/peerdb/alert-rules'
import { parsePeerDBLogAlertLevel } from '@/lib/peerdb/log-alert-settings'

/** The six concerns, in load order. The file name is `<concern>.yaml`. */
export const HEALTH_CONFIG_CONCERNS = [
  'alerts',
  'routing',
  'channels',
  'quiet-hours',
  'maintenance',
  'digest',
] as const

export type HealthConfigConcern = (typeof HEALTH_CONFIG_CONCERNS)[number]

/** Merge key: non-empty, bounded, no surrounding whitespace. */
const idSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^\S(.*\S)?$/, 'must not have leading/trailing whitespace')

/** An env var NAME that holds a secret — never the secret value itself. */
const envNameSchema = z
  .string()
  .regex(/^[A-Za-z_][A-Za-z0-9_]*$/, 'must be an environment variable name')

const severityFloorSchema = z.enum(['warning', 'critical'])

/** Non-secret destination fields (chat ids, regions, to/from, …). */
const targetSchema = z.record(z.string(), z.string())

function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

const HM_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

const METRIC_KEYS = Object.keys(METRIC_CATALOG) as [MetricKey, ...MetricKey[]]

export const declarativeCustomRuleSchema = z
  .strictObject({
    id: idSchema,
    name: z.string(),
    metric: z.enum(METRIC_KEYS),
    op: z.enum(['>', '>=', '<', '<=']),
    warning: z.number(),
    critical: z.number(),
    enabled: z.boolean().default(true),
  })
  .superRefine((value, ctx) => {
    // Reuse the UI rule-builder's validation (name bounds, finite numbers,
    // warning/critical ordering per operator) so both paths agree.
    const { id: _id, enabled: _enabled, ...input } = value
    const result = customRuleInputSchema.safeParse(input)
    if (!result.success) {
      for (const issue of result.error.issues) {
        ctx.addIssue({
          code: 'custom',
          message: issue.message,
          path: issue.path,
        })
      }
    }
  })

/**
 * A PeerDB mirror rule (#3699). Same fields as the Alert Settings form, with
 * `muteUntil` as an ISO-8601 timestamp; the warn/crit ordering check is the
 * one the API uses (`peerDBRuleFieldsSchema`).
 */
export const declarativePeerDBRuleSchema = z
  .strictObject({
    id: idSchema,
    check: z.enum(PEERDB_RULE_CHECKS),
    matchKind: z.enum(PEERDB_RULE_MATCH_KINDS).default('glob'),
    match: z.string(),
    warning: z.number(),
    critical: z.number(),
    severity: z.enum(PEERDB_RULE_SEVERITIES).default('critical'),
    enabled: z.boolean().default(true),
    muteUntil: z.iso.datetime({ offset: true }).nullable().default(null),
  })
  .superRefine((value, ctx) => {
    const { id: _id, muteUntil: _muteUntil, ...fields } = value
    const result = peerDBRuleFieldsSchema.safeParse(fields)
    if (!result.success) {
      for (const issue of result.error.issues) {
        ctx.addIssue({
          code: 'custom',
          message: issue.message,
          path: issue.path,
        })
      }
    }
  })

export const declarativeThresholdSchema = z.strictObject({
  warning: z.number().finite().optional(),
  critical: z.number().finite().optional(),
})

export const declarativeRouteSchema = z.strictObject({
  id: idSchema,
  /** Rule id, rule type, or `*`; may be a glob. */
  matchRule: z.string().min(1).default('*'),
  /** Host id, host name, or `*`; may be a glob. */
  matchHost: z.string().min(1).default('*'),
  provider: z.enum([
    'webhook',
    'pagerduty',
    'telegram',
    'ntfy',
    'pushover',
    'matrix',
  ]),
  enabled: z.boolean().default(true),
  minSeverity: severityFloorSchema.nullable().default(null),
  target: targetSchema.default({}),
  /** Env var holding the route's secret (webhook URL, routing key, token). */
  secretEnv: envNameSchema.optional(),
})

export const declarativeChannelSchema = z.strictObject({
  channel: z.enum(ALERT_CONFIG_CHANNELS),
  enabled: z.boolean().default(true),
  minSeverity: severityFloorSchema.nullable().default(null),
  target: targetSchema.default({}),
  /** Env var holding the channel's single secret. */
  secretEnv: envNameSchema.optional(),
})

export const declarativeWebhookTargetSchema = z.strictObject({
  id: idSchema,
  name: z.string().min(1).max(64),
  enabled: z.boolean().default(true),
  format: z.enum(CUSTOM_WEBHOOK_FORMATS).default('auto'),
  minSeverity: severityFloorSchema.nullable().default(null),
  titleTemplate: z.string().max(200).default(''),
  bodyTemplate: z.string().max(2000).default(''),
  /** `X-*` only, capped — the same rules as the UI and env paths. */
  headers: z
    .record(z.string(), z.string())
    .default({})
    .superRefine((headers, ctx) => {
      const { dropped } = sanitizeCustomHeaders(headers)
      if (dropped.length > 0) {
        // Header names only — values may be sensitive.
        ctx.addIssue({
          code: 'custom',
          message: `rejected headers: ${dropped.join(', ')}`,
        })
      }
    }),
  /** `false` = first alert and recovery only, no reminders. */
  repeat: z.boolean().default(true),
  /** `true` = raw JSON body also carries the structured `alert` block (#3998). */
  details: z.boolean().default(false),
  /** Env var holding the HTTPS webhook URL (credential-bearing). */
  urlEnv: envNameSchema,
  /** Env var holding a JSON object of secret headers. */
  headersEnv: envNameSchema.optional(),
})

/** A non-negative minute count / value delta (0 is allowed). */
const nonNegativeSchema = z.number().finite().min(0)

/**
 * Reminder pacing (#4049), the declarative form of
 * `HEALTH_ALERT_COOLDOWN_<SEVERITY>_MINUTES`,
 * `HEALTH_ALERT_REPEAT_MIN_DELTA[_<RULE>]` and
 * `HEALTH_ALERT_BACKOFF_MAX_MINUTES`,
 * `HEALTH_ALERT_MAX_PER_DESTINATION` and
 * `HEALTH_ALERT_LONG_FIRING_DIGEST_HOURS`. Every field is optional: an absent
 * field says nothing, so env keeps applying to it.
 */
export const declarativeRepeatSchema = z.strictObject({
  /** Per-severity re-notify cooldown in minutes; `0` = no reminders. */
  cooldownMinutes: z
    .strictObject({
      warning: nonNegativeSchema.optional(),
      critical: nonNegativeSchema.optional(),
    })
    .optional(),
  /** Min absolute value change for a reminder; the global value. */
  minDelta: nonNegativeSchema.optional(),
  /** Per-rule min delta, keyed by rule id. */
  minDeltaByRule: z.record(z.string(), nonNegativeSchema).optional(),
  /** Back-off cap in minutes while a value stays flat; `0` turns it off. */
  backoffMaxMinutes: nonNegativeSchema.optional(),
  /** Most individual notifications per destination per sweep; `0` = no cap. */
  maxPerDestination: z.number().int().min(0).optional(),
  /** Opt-in daily digest of alerts open this many hours; must be positive. */
  longFiringDigestHours: z.number().finite().positive().optional(),
})

/** A level name, spelled as the matching env var accepts it. */
function levelSchema<T extends string>(parse: (raw: string) => T | null) {
  return z.string().transform((raw, ctx) => {
    const level = parse(raw)
    if (level) return level
    ctx.addIssue({ code: 'custom', message: 'unknown log level' })
    return z.NEVER
  })
}

/**
 * Log alert levels (#4445), the declarative form of
 * `HEALTH_LOG_ALERT_MIN_LEVEL` and `PEERDB_LOG_ALERT_LEVEL`.
 */
export const declarativeLogAlertsSchema = z.strictObject({
  /** Minimum `system.text_log` level that raises the log entries alert. */
  minLevel: levelSchema(parseLogAlertLevel).optional(),
  /** Lowest PeerDB log level that feeds log-pattern alerts. */
  peerdbMinLevel: levelSchema(parsePeerDBLogAlertLevel).optional(),
})

export const declarativeQuietHoursSchema = z.strictObject({
  id: idSchema,
  days: z.array(z.number().int().min(0).max(6)).min(1),
  start: z.string().regex(HM_PATTERN, 'must be HH:mm'),
  end: z.string().regex(HM_PATTERN, 'must be HH:mm'),
  timezone: z
    .string()
    .min(1)
    .default('UTC')
    .refine(isValidTimeZone, 'must be an IANA timezone'),
  severityCap: z.literal('critical').nullable().default(null),
})

export const declarativeMaintenanceWindowSchema = z
  .strictObject({
    id: idSchema,
    /** `null`/omitted = all hosts. */
    hostId: z.number().int().min(0).nullable().default(null),
    reason: z.string().default(''),
    /** ISO-8601 timestamp. */
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }),
  })
  .refine((w) => Date.parse(w.endsAt) > Date.parse(w.startsAt), {
    message: 'endsAt must be after startsAt',
    path: ['endsAt'],
  })

export const declarativeDigestSchema = z.strictObject({
  enabled: z.boolean(),
  windowMinutes: z.number().int().min(0).max(1440),
})

export type DeclarativeCustomRule = z.infer<typeof declarativeCustomRuleSchema>
export type DeclarativePeerDBRule = z.infer<typeof declarativePeerDBRuleSchema>
export type DeclarativeThreshold = z.infer<typeof declarativeThresholdSchema>
export type DeclarativeRoute = z.infer<typeof declarativeRouteSchema>
export type DeclarativeChannel = z.infer<typeof declarativeChannelSchema>
export type DeclarativeWebhookTarget = z.infer<
  typeof declarativeWebhookTargetSchema
>
export type DeclarativeRepeat = z.infer<typeof declarativeRepeatSchema>
export type DeclarativeLogAlerts = z.infer<typeof declarativeLogAlertsSchema>
export type DeclarativeQuietHours = z.infer<typeof declarativeQuietHoursSchema>
export type DeclarativeMaintenanceWindow = z.infer<
  typeof declarativeMaintenanceWindowSchema
>
export type DeclarativeDigest = z.infer<typeof declarativeDigestSchema>

// Files: top-level shape per concern. Lists are validated entry-by-entry by
// the loader, so one bad entry does not drop its siblings.

const list = z.array(z.unknown()).default([])

export const HEALTH_CONFIG_FILE_SCHEMAS = {
  alerts: z.strictObject({
    rules: list,
    peerdbRules: list,
    thresholds: z.record(z.string(), z.unknown()).default({}),
    /** Validated by the loader (`declarativeRepeatSchema`), not here. */
    repeat: z.unknown().optional(),
    /** Validated by the loader (`declarativeLogAlertsSchema`), not here. */
    logAlerts: z.unknown().optional(),
  }),
  routing: z.strictObject({ routes: list }),
  channels: z.strictObject({ channels: list, webhookTargets: list }),
  'quiet-hours': z.strictObject({ windows: list }),
  maintenance: z.strictObject({ windows: list }),
  digest: declarativeDigestSchema,
} as const satisfies Record<HealthConfigConcern, z.ZodType>

/**
 * One source's contribution. Every field is keyed by its merge key so the
 * merge helper (#3497) can union across layers without re-deriving keys.
 * An absent key means "this source says nothing", never "delete".
 */
export interface HealthConfigData {
  customRules: Record<string, DeclarativeCustomRule>
  /** Keyed by rule name (the `ThresholdsMap` key). */
  thresholds: Record<string, DeclarativeThreshold>
  peerdbRules: Record<string, DeclarativePeerDBRule>
  routes: Record<string, DeclarativeRoute>
  /** Keyed by channel name. */
  channels: Record<string, DeclarativeChannel>
  webhookTargets: Record<string, DeclarativeWebhookTarget>
  quietHours: Record<string, DeclarativeQuietHours>
  maintenanceWindows: Record<string, DeclarativeMaintenanceWindow>
  /** Single value (merge key `__digest__`); `undefined` = not set here. */
  digest?: DeclarativeDigest
  /** Reminder pacing (#4049); `undefined` = not set here. */
  repeat?: DeclarativeRepeat
  /** Log alert levels (#4445); `undefined` = not set here. */
  logAlerts?: DeclarativeLogAlerts
}

/**
 * Env-sourced webhook targets are already resolved by
 * `loadEnvCustomWebhookTargets` (URL and secret headers included), so the env
 * layer carries that runtime shape rather than the `*Env` reference shape.
 */
export type HealthConfigEnvData = Omit<HealthConfigData, 'webhookTargets'> & {
  webhookTargets: Record<string, CustomWebhookTarget>
}

/** Sources, lowest precedence first. `d1` is layered on by #3497. */
export type HealthConfigSource = 'env' | 'file'

export type HealthConfigLayer =
  | { source: 'env'; data: HealthConfigEnvData }
  | { source: 'file'; directory: string; data: HealthConfigData }

export interface HealthConfigSkip {
  file: string
  /** Where inside the file, e.g. `routes[2]`; absent for whole-file skips. */
  entry?: string
  error: string
}

export function emptyHealthConfigData(): HealthConfigData {
  return {
    customRules: {},
    thresholds: {},
    peerdbRules: {},
    routes: {},
    channels: {},
    webhookTargets: {},
    quietHours: {},
    maintenanceWindows: {},
  }
}
