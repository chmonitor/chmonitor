/**
 * Log alert level store: the saved level is one reserved row in
 * `alert_channel_config`; it wins over env, and with no D1 the env applies.
 */

import { installHealthPlatformMock } from './__tests__/platform-mock'
import { _resetHealthConfigCache } from './declarative/loader'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

interface Row {
  owner_id: string
  channel: string
  target_json: string | null
}

function makeFakeD1() {
  const rows: Row[] = []
  return {
    _rows: rows,
    prepare(sql: string) {
      const isInsert = /^\s*INSERT INTO/i.test(sql)
      return {
        bind(...args: unknown[]) {
          return {
            async run() {
              if (!isInsert) throw new Error('fake: run on non-insert')
              const [ownerId, channel, targetJson] = args as string[]
              const existing = rows.find(
                (r) => r.owner_id === ownerId && r.channel === channel
              )
              if (existing) existing.target_json = targetJson
              else
                rows.push({
                  owner_id: ownerId,
                  channel,
                  target_json: targetJson,
                })
              return { meta: { changes: 1 } }
            },
            async all<T>() {
              const [ownerId, channel] = args as string[]
              return {
                results: rows.filter(
                  (r) => r.owner_id === ownerId && r.channel === channel
                ) as unknown as T[],
              }
            },
          }
        },
      }
    },
  }
}

let currentDb: ReturnType<typeof makeFakeD1> | { prepare: () => never } | null =
  null
installHealthPlatformMock(() => currentDb)

const { getLogAlertLevel, resolveLogAlertLevel, setLogAlertLevel } =
  await import('./log-alert-level-store')

const ENV = 'HEALTH_LOG_ALERT_MIN_LEVEL'

function restore(key: string, value: string | undefined) {
  if (value === undefined) delete process.env[key]
  else process.env[key] = value
}

beforeEach(() => {
  currentDb = makeFakeD1()
  delete process.env[ENV]
})
afterEach(() => {
  delete process.env[ENV]
})

describe('log-alert-level-store', () => {
  test('set then get round-trips', async () => {
    expect(await setLogAlertLevel('', 'Error')).toBe('Error')
    expect(await getLogAlertLevel('')).toBe('Error')
  })

  test('resolve: saved row beats env, env beats default', async () => {
    expect(await resolveLogAlertLevel('')).toEqual({
      level: 'Fatal',
      source: 'default',
    })
    process.env[ENV] = 'Critical'
    expect(await resolveLogAlertLevel('')).toEqual({
      level: 'Critical',
      source: 'env',
    })
    await setLogAlertLevel('', 'Warning')
    expect(await resolveLogAlertLevel('')).toEqual({
      level: 'Warning',
      source: 'd1',
    })
  })

  test('resolve: saved row beats alerts.yaml, which beats env', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'chm-log-level-'))
    const previous = {
      directory: process.env.CHM_HEALTH_CONFIG_DIRECTORY,
      ssr: process.env.SSR,
    }
    writeFileSync(join(dir, 'alerts.yaml'), 'logAlerts:\n  minLevel: Error\n')
    process.env.CHM_HEALTH_CONFIG_DIRECTORY = dir
    process.env.SSR = 'true'
    process.env[ENV] = 'Critical'
    _resetHealthConfigCache()
    try {
      expect(await resolveLogAlertLevel('')).toEqual({
        level: 'Error',
        source: 'file',
      })
      await setLogAlertLevel('', 'Warning')
      expect(await resolveLogAlertLevel('')).toEqual({
        level: 'Warning',
        source: 'd1',
      })
    } finally {
      rmSync(dir, { recursive: true, force: true })
      restore('CHM_HEALTH_CONFIG_DIRECTORY', previous.directory)
      restore('SSR', previous.ssr)
      _resetHealthConfigCache()
    }
  })

  test('owners are isolated', async () => {
    await setLogAlertLevel('owner-a', 'Error')
    expect(await getLogAlertLevel('owner-b')).toBeNull()
    expect((await resolveLogAlertLevel('owner-b')).level).toBe('Fatal')
  })

  test('an unknown stored level is ignored', async () => {
    const db = currentDb as ReturnType<typeof makeFakeD1>
    db._rows.push({
      owner_id: '',
      channel: '__log_alert_level__',
      target_json: '{"level":"Trace"}',
    })
    expect(await getLogAlertLevel('')).toBeNull()
  })

  test('fail-open: no D1 => null results, env still applies', async () => {
    currentDb = null
    process.env[ENV] = 'Error'
    expect(await setLogAlertLevel('', 'Warning')).toBeNull()
    expect(await getLogAlertLevel('')).toBeNull()
    expect((await resolveLogAlertLevel('')).level).toBe('Error')
  })

  test('fail-open: a throwing D1 never throws', async () => {
    currentDb = {
      prepare() {
        throw new Error('boom')
      },
    }
    expect(await setLogAlertLevel('', 'Error')).toBeNull()
    expect(await getLogAlertLevel('')).toBeNull()
  })
})
