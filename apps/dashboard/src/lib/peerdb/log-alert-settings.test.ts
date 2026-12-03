import {
  DEFAULT_PEERDB_LOG_ALERT_LEVEL,
  DEFAULT_PEERDB_LOG_PATTERN_SPIKE_COUNT,
  parsePeerDBLogAlertLevel,
  parsePeerDBSpikeCount,
  peerDBLogAlertSettingsSchema,
  resolvePeerDBLogAlertSettings,
} from './log-alert-settings'
import { describe, expect, test } from 'bun:test'

describe('resolvePeerDBLogAlertSettings', () => {
  test('defaults are error and 50', () => {
    const s = resolvePeerDBLogAlertSettings(null, {})
    expect(s.logLevel).toBe(DEFAULT_PEERDB_LOG_ALERT_LEVEL)
    expect(s.logLevel).toBe('error')
    expect(s.spikeCount).toBe(DEFAULT_PEERDB_LOG_PATTERN_SPIKE_COUNT)
    expect(s.sources).toEqual({ logLevel: 'default', spikeCount: 'default' })
  })

  test('env overrides the defaults', () => {
    const s = resolvePeerDBLogAlertSettings(null, {
      PEERDB_LOG_ALERT_LEVEL: 'WARN',
      PEERDB_LOG_PATTERN_SPIKE_COUNT: '120',
    })
    expect(s.logLevel).toBe('warn')
    expect(s.spikeCount).toBe(120)
    expect(s.sources).toEqual({ logLevel: 'env', spikeCount: 'env' })
  })

  test('a saved value beats env', () => {
    const s = resolvePeerDBLogAlertSettings(
      { logLevel: 'error', spikeCount: 7 },
      { PEERDB_LOG_ALERT_LEVEL: 'warn', PEERDB_LOG_PATTERN_SPIKE_COUNT: '120' }
    )
    expect(s).toMatchObject({ logLevel: 'error', spikeCount: 7 })
    expect(s.sources).toEqual({ logLevel: 'saved', spikeCount: 'saved' })
  })

  test('junk env falls back to the default instead of disabling alerts', () => {
    const s = resolvePeerDBLogAlertSettings(null, {
      PEERDB_LOG_ALERT_LEVEL: 'fatal',
      PEERDB_LOG_PATTERN_SPIKE_COUNT: '0',
    })
    expect(s).toMatchObject({ logLevel: 'error', spikeCount: 50 })
  })
})

describe('parsers and schema', () => {
  test('level parser is case-insensitive and strict', () => {
    expect(parsePeerDBLogAlertLevel(' Error ')).toBe('error')
    expect(parsePeerDBLogAlertLevel('warning')).toBeNull()
    expect(parsePeerDBLogAlertLevel(undefined)).toBeNull()
  })

  test('spike count parser takes whole numbers from 1 only', () => {
    expect(parsePeerDBSpikeCount('1')).toBe(1)
    expect(parsePeerDBSpikeCount('1.5')).toBeNull()
    expect(parsePeerDBSpikeCount('-3')).toBeNull()
    expect(parsePeerDBSpikeCount('0')).toBeNull()
  })

  test('write schema rejects a bad level or count', () => {
    const ok = { logLevel: 'warn', spikeCount: 10 }
    expect(peerDBLogAlertSettingsSchema.safeParse(ok).success).toBe(true)
    expect(
      peerDBLogAlertSettingsSchema.safeParse({ ...ok, logLevel: 'info' })
        .success
    ).toBe(false)
    expect(
      peerDBLogAlertSettingsSchema.safeParse({ ...ok, spikeCount: 0 }).success
    ).toBe(false)
  })
})
