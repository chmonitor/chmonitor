/**
 * `alerts.yaml` `logAlerts:` sets both log alert levels (#4445). Precedence:
 * saved value > file > env > default.
 */

import { resolveLogAlertLevel } from '../log-alert-level-store'
import { _resetHealthConfigCache, loadHealthConfigFiles } from './loader'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { getPeerDBLogAlertSettings } from '@/lib/peerdb/log-alert-settings-store'

const ENV_KEYS = [
  'CHM_HEALTH_CONFIG_DIRECTORY',
  'SSR',
  'HEALTH_LOG_ALERT_MIN_LEVEL',
  'PEERDB_LOG_ALERT_LEVEL',
] as const
const saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]))

let dir: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'chm-log-alerts-'))
  for (const key of ENV_KEYS) delete process.env[key]
  process.env.CHM_HEALTH_CONFIG_DIRECTORY = dir
  process.env.SSR = 'true'
  _resetHealthConfigCache()
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key]
    else process.env[key] = saved[key]
  }
  _resetHealthConfigCache()
})

const write = (yaml: string) => writeFileSync(join(dir, 'alerts.yaml'), yaml)

describe('alerts.yaml logAlerts', () => {
  test('the file sets both levels, case-insensitively', async () => {
    write('logAlerts:\n  minLevel: error\n  peerdbMinLevel: WARN\n')

    expect(await resolveLogAlertLevel('')).toEqual({
      level: 'Error',
      source: 'file',
    })
    const peerdb = await getPeerDBLogAlertSettings('')
    expect(peerdb.logLevel).toBe('warn')
    expect(peerdb.sources.logLevel).toBe('file')
  })

  test('the file beats env', async () => {
    write('logAlerts:\n  minLevel: Critical\n  peerdbMinLevel: error\n')
    process.env.HEALTH_LOG_ALERT_MIN_LEVEL = 'Warning'
    process.env.PEERDB_LOG_ALERT_LEVEL = 'warn'

    expect((await resolveLogAlertLevel('')).level).toBe('Critical')
    expect((await getPeerDBLogAlertSettings('')).logLevel).toBe('error')
  })

  test('env keeps applying to a key the file omits', async () => {
    write('logAlerts:\n  minLevel: Error\n')
    process.env.PEERDB_LOG_ALERT_LEVEL = 'warn'

    const peerdb = await getPeerDBLogAlertSettings('')
    expect(peerdb.logLevel).toBe('warn')
    expect(peerdb.sources.logLevel).toBe('env')
  })

  test('an unknown level skips only the logAlerts block', async () => {
    write(
      [
        'logAlerts:',
        '  minLevel: Trace',
        'thresholds:',
        '  disk-usage:',
        '    warning: 70',
      ].join('\n')
    )
    process.env.HEALTH_LOG_ALERT_MIN_LEVEL = 'Warning'

    const loaded = loadHealthConfigFiles(dir)
    expect(loaded.skipped.map((s) => s.entry)).toEqual(['logAlerts'])
    expect(loaded.data.thresholds['disk-usage']).toEqual({ warning: 70 })
    expect((await resolveLogAlertLevel('')).level).toBe('Warning')
  })
})
