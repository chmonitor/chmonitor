/**
 * The two delivery limits the settings UI can set (#4444): the per-destination
 * cap and the reminder back-off cap. Pure and client-safe.
 *
 * Precedence per value: saved > `alerts.yaml` `repeat:` > env > default.
 */

import { z } from 'zod'

import type { ResolvedRepeatConfig } from './declarative/repeat'

export const MAX_NOTIFICATIONS_PER_DESTINATION = 10_000
/** 30 days. */
export const MAX_BACKOFF_MINUTES = 43_200

const wholeUpTo = (max: number) => z.number().int().min(0).max(max).nullable()

/** `null` = not saved, so the next source applies. Both are sent on a save. */
export const notificationLimitsSchema = z.object({
  /** Individual notifications per destination per sweep; `0` = no cap. */
  maxPerDestination: wholeUpTo(MAX_NOTIFICATIONS_PER_DESTINATION),
  /** Longest gap between reminders in minutes; `0` = fixed interval. */
  backoffMaxMinutes: wholeUpTo(MAX_BACKOFF_MINUTES),
})

export type NotificationLimits = z.infer<typeof notificationLimitsSchema>

/** The limits one sweep runs with. */
export interface DeliveryLimits {
  maxPerDestination: number
  backoffMaxMinutes: number
  /** False = the built-in back-off default, which covers warnings only. */
  backoffExplicit: boolean
}

/**
 * Lay the saved limits over the file/env/default resolution. A saved back-off
 * cap counts as explicit, so it also covers critical reminders, exactly like
 * setting `HEALTH_ALERT_BACKOFF_MAX_MINUTES`.
 */
export function applySavedLimits(
  repeat: ResolvedRepeatConfig,
  saved: NotificationLimits | null
): ResolvedRepeatConfig {
  const cap = saved?.maxPerDestination ?? null
  const backoff = saved?.backoffMaxMinutes ?? null
  return {
    ...repeat,
    ...(cap === null ? {} : { maxPerDestination: cap }),
    ...(backoff === null
      ? {}
      : {
          repeatBackoffMaxMs: backoff === 0 ? null : backoff * 60_000,
          repeatBackoffExplicit: true,
        }),
  }
}

export function deliveryLimitsOf(repeat: ResolvedRepeatConfig): DeliveryLimits {
  return {
    maxPerDestination: repeat.maxPerDestination,
    backoffMaxMinutes: (repeat.repeatBackoffMaxMs ?? 0) / 60_000,
    backoffExplicit: repeat.repeatBackoffExplicit,
  }
}
