/**
 * `alerts.yaml` `repeat:` reaches the sweep's pacing config (#4049) with the
 * same file > env precedence as thresholds.
 */

import { _resetHealthConfigCache, loadHealthConfigFiles } from './loader'
import { resolveRepeatConfig } from './repeat'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

let dir: string
const saved = { ...process.env }

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'chm-repeat-'))
  process.env.CHM_HEALTH_CONFIG_DIRECTORY = dir
  process.env.SSR = 'true'
  _resetHealthConfigCache()
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
  restoreEnv(saved)
  _resetHealthConfigCache()
})

const write = (yaml: string) => writeFileSync(join(dir, 'alerts.yaml'), yaml)
const IDS = ['disk-usage', 'replication-lag']

describe('alerts.yaml repeat', () => {
  test('loads every key and resolves it', async () => {
    write(
      [
        'repeat:',
        '  cooldownMinutes:',
        '    warning: 120',
        '    critical: 15',
        '  minDelta: 2',
        '  minDeltaByRule:',
        '    disk-usage: 10',
        '  backoffMaxMinutes: 240',
      ].join('\n')
    )
    const r = await resolveRepeatConfig(IDS)
    expect(r.bySeverity).toEqual({ warning: 7_200_000, critical: 900_000 })
    expect(r.repeatMinDelta).toEqual({
      default: 2,
      byRule: { 'disk-usage': 10, 'replication-lag': 2 },
    })
    expect(r.repeatBackoffMaxMs).toBe(240 * 60_000)
  })

  test('no file and no env keeps only the defaults', async () => {
    expect(await resolveRepeatConfig(IDS)).toEqual({
      bySeverity: {},
      repeatMinDelta: {
        default: null,
        byRule: { 'disk-usage': null, 'replication-lag': null },
      },
      repeatBackoffMaxMs: 1440 * 60_000,
      repeatBackoffExplicit: false,
      maxPerDestination: 10,
      longFiringDigestMs: null,
    })
  })

  test('file beats env per key; env fills keys the file omits', async () => {
    write('repeat:\n  cooldownMinutes:\n    critical: 5\n  minDelta: 1\n')
    process.env.HEALTH_ALERT_COOLDOWN_CRITICAL_MINUTES = '30'
    process.env.HEALTH_ALERT_COOLDOWN_WARNING_MINUTES = '90'
    process.env.HEALTH_ALERT_REPEAT_MIN_DELTA = '9'
    process.env.HEALTH_ALERT_BACKOFF_MAX_MINUTES = '60'
    const r = await resolveRepeatConfig(IDS)
    expect(r.bySeverity).toEqual({ critical: 300_000, warning: 5_400_000 })
    expect(r.repeatMinDelta.default).toBe(1)
    expect(r.repeatBackoffMaxMs).toBe(3_600_000)
  })

  test('env per-rule min delta beats the file global; file per-rule beats env per-rule', async () => {
    write('repeat:\n  minDelta: 1\n  minDeltaByRule:\n    replication-lag: 7\n')
    process.env.HEALTH_ALERT_REPEAT_MIN_DELTA_DISK_USAGE = '4'
    process.env.HEALTH_ALERT_REPEAT_MIN_DELTA_REPLICATION_LAG = '99'
    const r = await resolveRepeatConfig(IDS)
    expect(r.repeatMinDelta.byRule).toEqual({
      'disk-usage': 4,
      'replication-lag': 7,
    })
  })

  test('an explicit 0 turns back-off off, from the file or from env', async () => {
    write('repeat:\n  backoffMaxMinutes: 0\n')
    expect((await resolveRepeatConfig(IDS)).repeatBackoffMaxMs).toBeNull()
    _resetHealthConfigCache()
    write('repeat:\n  minDelta: 1\n')
    process.env.HEALTH_ALERT_BACKOFF_MAX_MINUTES = '0'
    expect((await resolveRepeatConfig(IDS)).repeatBackoffMaxMs).toBeNull()
  })

  test('maxPerDestination: file beats env, 0 is allowed, negative is rejected', async () => {
    process.env.HEALTH_ALERT_MAX_PER_DESTINATION = '4'
    expect((await resolveRepeatConfig(IDS)).maxPerDestination).toBe(4)
    _resetHealthConfigCache()
    write('repeat:\n  maxPerDestination: 0\n')
    expect((await resolveRepeatConfig(IDS)).maxPerDestination).toBe(0)
    _resetHealthConfigCache()
    write('repeat:\n  maxPerDestination: -2\n')
    expect(loadHealthConfigFiles(dir).data.repeat).toBeUndefined()
  })

  test('back-off counts as explicit when env or yaml sets it, including 0', async () => {
    expect((await resolveRepeatConfig(IDS)).repeatBackoffExplicit).toBe(false)
    process.env.HEALTH_ALERT_BACKOFF_MAX_MINUTES = '30'
    expect((await resolveRepeatConfig(IDS)).repeatBackoffExplicit).toBe(true)
    delete process.env.HEALTH_ALERT_BACKOFF_MAX_MINUTES
    _resetHealthConfigCache()
    write('repeat:\n  backoffMaxMinutes: 0\n')
    const off = await resolveRepeatConfig(IDS)
    expect(off.repeatBackoffExplicit).toBe(true)
    expect(off.repeatBackoffMaxMs).toBeNull()
  })

  test('env alone still applies', async () => {
    process.env.HEALTH_ALERT_BACKOFF_MAX_MINUTES = '30'
    expect((await resolveRepeatConfig(IDS)).repeatBackoffMaxMs).toBe(1_800_000)
  })

  test('invalid values skip the whole repeat block and keep env', () => {
    write('repeat:\n  backoffMaxMinutes: -1\n')
    const result = loadHealthConfigFiles(dir)
    expect(result.data.repeat).toBeUndefined()
    expect(result.skipped).toHaveLength(1)
    expect(result.skipped[0]?.entry).toBe('repeat')
  })

  test('unknown rule ids in minDeltaByRule are ignored', async () => {
    write('repeat:\n  minDeltaByRule:\n    nope: 3\n')
    const r = await resolveRepeatConfig(IDS)
    expect(r.repeatMinDelta.byRule).toEqual({
      'disk-usage': null,
      'replication-lag': null,
    })
  })
})

describe('long-firing digest setting', () => {
  test('is off by default', async () => {
    expect((await resolveRepeatConfig(IDS)).longFiringDigestMs).toBeNull()
  })

  test('env alone turns it on, in hours', async () => {
    process.env.HEALTH_ALERT_LONG_FIRING_DIGEST_HOURS = '24'
    expect((await resolveRepeatConfig(IDS)).longFiringDigestMs).toBe(
      24 * 3_600_000
    )
  })

  test('invalid env values leave it off', async () => {
    for (const bad of ['0', '-3', 'abc', '']) {
      process.env.HEALTH_ALERT_LONG_FIRING_DIGEST_HOURS = bad
      expect((await resolveRepeatConfig(IDS)).longFiringDigestMs).toBeNull()
    }
  })

  test('alerts.yaml beats env', async () => {
    write('repeat:\n  longFiringDigestHours: 6\n')
    process.env.HEALTH_ALERT_LONG_FIRING_DIGEST_HOURS = '48'
    expect((await resolveRepeatConfig(IDS)).longFiringDigestMs).toBe(
      6 * 3_600_000
    )
  })
})

function restoreEnv(saved: Record<string, string | undefined>): void {
  for (const key of Object.keys(process.env)) {
    if (!(key in saved)) delete process.env[key]
  }
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
}
