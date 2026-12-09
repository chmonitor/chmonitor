/**
 * Tests for the time-window digest buffer store (#2663).
 *
 * The buffer parks a finding's groupable delivery entries until a `flush_after`
 * deadline; a later sweep takes (reads + deletes) the due ones and groups them.
 * These tests exercise the real insert/select-due/delete SQL through a
 * behavioral D1 fake, the "only due rows" boundary, take-deletes-rows, and the
 * fail-open degrade with no / a throwing D1.
 */

import type { AlertPayload } from './adapters/types'
import type { BufferedDigestEntry } from './alert-digest-buffer-store'

import { installHealthPlatformMock } from './__tests__/platform-mock'
import { beforeEach, describe, expect, test } from 'bun:test'

interface FakeBufferRow {
  id: string
  owner_id: string
  flush_after: number
  entry_json: string
  created_at: number
}

function makeFakeD1() {
  const rows: FakeBufferRow[] = []
  function prepare(sql: string) {
    const isInsert = /^\s*INSERT INTO/i.test(sql)
    const isDeleteReturning = /^\s*DELETE/i.test(sql) && /RETURNING/i.test(sql)
    return {
      bind(...args: unknown[]) {
        return {
          async run() {
            if (isInsert) {
              const [id, ownerId, flushAfter, entryJson, createdAt] = args as [
                string,
                string,
                number,
                string,
                number,
              ]
              rows.push({
                id,
                owner_id: ownerId,
                flush_after: flushAfter,
                entry_json: entryJson,
                created_at: createdAt,
              })
              return { meta: { changes: 1 } }
            }
            throw new Error('fake: run on unexpected sql')
          },
          async all<T>() {
            if (!isDeleteReturning)
              throw new Error('fake: all on unexpected sql')
            // D1's `DELETE ... RETURNING`: the delete and the returned rows
            // are one atomic step, exactly like the real engine.
            const [ownerId, now, limit] = args as [string, number, number]
            const due = rows
              .filter((r) => r.owner_id === ownerId && r.flush_after <= now)
              .sort(
                (a, b) =>
                  a.flush_after - b.flush_after || a.created_at - b.created_at
              )
              .slice(0, limit)
            for (const row of due) rows.splice(rows.indexOf(row), 1)
            return {
              results: due.map(({ id, entry_json }) => ({
                id,
                entry_json,
              })) as T[],
            }
          },
        }
      },
    }
  }
  async function batch(stmts: { run(): Promise<unknown> }[]) {
    return Promise.all(stmts.map((s) => s.run()))
  }
  return { prepare, batch, _rows: rows }
}

function makeThrowingD1() {
  return {
    prepare() {
      throw new Error('boom: D1 unavailable')
    },
  }
}

let currentDb:
  | ReturnType<typeof makeFakeD1>
  | ReturnType<typeof makeThrowingD1>
  | null = null

installHealthPlatformMock(() => currentDb)

const { bufferDigestEntries, takeDueDigestEntries } = await import(
  './alert-digest-buffer-store'
)

function payload(over: Partial<AlertPayload> = {}): AlertPayload {
  return {
    severity: 'warning',
    hostLabel: 'prod-ch',
    hostId: 0,
    metric: 'disk-usage',
    value: 82,
    title: 'Disk usage',
    label: '82% used',
    timestamp: '2026-07-18T00:00:00.000Z',
    ...over,
  }
}

const webhookEntry: BufferedDigestEntry = {
  kind: 'webhook',
  url: 'https://hooks.slack.com/services/T/B/X',
  text: '[WARNING] Disk usage — 82% used (host prod-ch)',
  payload: payload(),
}

beforeEach(() => {
  currentDb = makeFakeD1()
})

describe('alert-digest-buffer-store', () => {
  test('buffered entries become due only after flush_after', async () => {
    const ok = await bufferDigestEntries('', [webhookEntry], 1_000)
    expect(ok).toBe(true)

    // Not yet due.
    expect(await takeDueDigestEntries('', 999)).toEqual([])
    // Due at/after the deadline.
    const due = await takeDueDigestEntries('', 1_000)
    expect(due).toHaveLength(1)
    expect(due[0]).toMatchObject({ kind: 'webhook', url: webhookEntry.url })
  })

  test('take deletes the rows it returns (no re-flush)', async () => {
    await bufferDigestEntries('', [webhookEntry, webhookEntry], 500)
    const first = await takeDueDigestEntries('', 1_000)
    expect(first).toHaveLength(2)
    // Second take sees nothing — the rows were consumed.
    expect(await takeDueDigestEntries('', 1_000)).toEqual([])
  })

  test('two takes in a row: the second is empty', async () => {
    const db = makeFakeD1()
    currentDb = db
    await bufferDigestEntries('', [webhookEntry], 500)
    expect(await takeDueDigestEntries('', 1_000)).toHaveLength(1)
    expect(await takeDueDigestEntries('', 1_000)).toEqual([])
    expect(db._rows).toHaveLength(0)
  })

  test('concurrent takes claim disjoint sets (atomic claim)', async () => {
    const urls = [
      'https://hooks.slack.com/services/T/B/1',
      'https://hooks.slack.com/services/T/B/2',
      'https://hooks.slack.com/services/T/B/3',
    ]
    for (const url of urls) {
      await bufferDigestEntries('', [{ ...webhookEntry, url }], 500)
    }
    const [a, b] = await Promise.all([
      takeDueDigestEntries('', 1_000),
      takeDueDigestEntries('', 1_000),
    ])
    const taken = [...a, ...b].map((e) =>
      e.kind === 'webhook' ? e.url : 'telegram'
    )
    // Every buffered entry exactly once: no row is claimed by both takes.
    expect(taken.sort()).toEqual([...urls].sort())
  })

  test('take is owner-scoped', async () => {
    await bufferDigestEntries('owner-a', [webhookEntry], 500)
    await bufferDigestEntries('owner-b', [webhookEntry], 500)
    expect(await takeDueDigestEntries('owner-a', 1_000)).toHaveLength(1)
    expect(await takeDueDigestEntries('owner-b', 1_000)).toHaveLength(1)
  })

  test('buffering an empty list is a no-op (false)', async () => {
    expect(await bufferDigestEntries('', [], 1_000)).toBe(false)
  })

  test('fail-open: no D1 binding => false / []', async () => {
    currentDb = null
    expect(await bufferDigestEntries('', [webhookEntry], 1_000)).toBe(false)
    expect(await takeDueDigestEntries('', 1_000)).toEqual([])
  })

  test('fail-open: a throwing D1 never throws out of the store', async () => {
    currentDb = makeThrowingD1()
    expect(await bufferDigestEntries('', [webhookEntry], 1_000)).toBe(false)
    expect(await takeDueDigestEntries('', 1_000)).toEqual([])
  })
})
