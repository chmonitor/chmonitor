/**
 * PeerDB log-alert settings: the minimum log level that feeds log-pattern
 * alerts, and the count at which one pattern escalates to a critical spike.
 *
 * Pure and client-safe (the rules panel imports it). Precedence, highest
 * first: the value saved in Alert Settings, then `alerts.yaml` (level only),
 * then the environment, then the built-in default. A junk env value falls through to the default instead of
 * disabling alerts.
 */

import { z } from 'zod'

/** `error` reads ERROR logs only; `warn` reads WARN and ERROR logs. */
export const PEERDB_LOG_ALERT_LEVELS = ['error', 'warn'] as const
export type PeerDBLogAlertLevel = (typeof PEERDB_LOG_ALERT_LEVELS)[number]

export const DEFAULT_PEERDB_LOG_ALERT_LEVEL: PeerDBLogAlertLevel = 'error'
export const DEFAULT_PEERDB_LOG_PATTERN_SPIKE_COUNT = 50
export const MAX_PEERDB_LOG_PATTERN_SPIKE_COUNT = 1_000_000

export interface PeerDBLogAlertSettings {
  logLevel: PeerDBLogAlertLevel
  spikeCount: number
}

/** Where each effective value came from. */
export type PeerDBLogAlertSource = 'saved' | 'file' | 'env' | 'default'

export interface ResolvedPeerDBLogAlertSettings extends PeerDBLogAlertSettings {
  sources: { logLevel: PeerDBLogAlertSource; spikeCount: PeerDBLogAlertSource }
}

/** Body of the settings write: both values are always sent together. */
export const peerDBLogAlertSettingsSchema = z.object({
  logLevel: z.enum(PEERDB_LOG_ALERT_LEVELS),
  spikeCount: z.number().int().min(1).max(MAX_PEERDB_LOG_PATTERN_SPIKE_COUNT),
})

export function parsePeerDBLogAlertLevel(
  raw: string | undefined
): PeerDBLogAlertLevel | null {
  const v = raw?.trim().toLowerCase()
  return v === 'error' || v === 'warn' ? v : null
}

export function parsePeerDBSpikeCount(raw: string | undefined): number | null {
  const t = raw?.trim()
  if (!t || !/^\d+$/.test(t)) return null
  const n = Number(t)
  return n >= 1 && n <= MAX_PEERDB_LOG_PATTERN_SPIKE_COUNT ? n : null
}

/** Saved value, else `alerts.yaml`, else env, else default. Pure. */
export function resolvePeerDBLogAlertSettings(
  saved: PeerDBLogAlertSettings | null,
  env: Record<string, string | undefined>,
  fileLevel?: PeerDBLogAlertLevel
): ResolvedPeerDBLogAlertSettings {
  const envLevel = parsePeerDBLogAlertLevel(env.PEERDB_LOG_ALERT_LEVEL)
  const envSpike = parsePeerDBSpikeCount(env.PEERDB_LOG_PATTERN_SPIKE_COUNT)
  return {
    logLevel:
      saved?.logLevel ??
      fileLevel ??
      envLevel ??
      DEFAULT_PEERDB_LOG_ALERT_LEVEL,
    spikeCount:
      saved?.spikeCount ?? envSpike ?? DEFAULT_PEERDB_LOG_PATTERN_SPIKE_COUNT,
    sources: {
      logLevel: saved
        ? 'saved'
        : fileLevel
          ? 'file'
          : envLevel
            ? 'env'
            : 'default',
      spikeCount: saved ? 'saved' : envSpike !== null ? 'env' : 'default',
    },
  }
}
