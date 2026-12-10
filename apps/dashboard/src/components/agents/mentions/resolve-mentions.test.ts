import type { Mention } from './types'

import { resolveMentionContext } from './resolve-mentions'
import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import * as apiFetchModule from '@/lib/swr/api-fetch'

/**
 * Records how many schema requests are in flight at once.
 *
 * The fake yields one microtask before finishing: a serial caller starts the
 * next request only after that microtask, so its in-flight count never passes
 * 1, while a `Promise.all` caller starts every request synchronously and is
 * observed at 2+. No timers, so the result is deterministic.
 */
function installConcurrencyTrackingFetch() {
  const calls: string[] = []
  let inFlight = 0
  let maxInFlight = 0

  const spy = spyOn(apiFetchModule, 'apiFetch').mockImplementation(
    (input: RequestInfo | URL) => {
      const url = String(input)
      calls.push(url)
      inFlight++
      maxInFlight = Math.max(maxInFlight, inFlight)

      const table =
        new URL(url, 'http://localhost').searchParams.get('table') ?? ''

      return Promise.resolve().then(() => {
        inFlight--
        return new Response(
          JSON.stringify({
            data: [
              {
                name: `col_${table}`,
                type: 'UInt8',
                default_kind: '',
                comment: '',
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      })
    }
  )

  return {
    calls,
    get maxInFlight() {
      return maxInFlight
    },
    restore: () => spy.mockRestore(),
  }
}

function tableMention(id: string, database: string, table: string): Mention {
  return {
    id,
    type: 'table',
    label: table,
    value: `${database}.${table}`,
    database,
    table,
  }
}

const trackers: Array<{ restore: () => void }> = []

afterEach(() => {
  for (const tracker of trackers.splice(0)) tracker.restore()
})

describe('resolveMentionContext', () => {
  test('fetches distinct tables concurrently', async () => {
    const tracker = installConcurrencyTrackingFetch()
    trackers.push(tracker)

    await resolveMentionContext(
      [tableMention('1', 'db', 'a'), tableMention('2', 'db', 'b')],
      null,
      'hello',
      { hostId: 0 }
    )

    expect(tracker.calls).toHaveLength(2)
    expect(tracker.maxInFlight).toBeGreaterThan(1)
  })

  test('dedupes repeated tables but keeps every section in mention order', async () => {
    const tracker = installConcurrencyTrackingFetch()
    trackers.push(tracker)

    const resource: Mention = {
      id: 'r',
      type: 'resource',
      label: 'ZooKeeper',
      value: 'zookeeper',
    }

    const output = await resolveMentionContext(
      [
        tableMention('1', 'db', 'a'),
        resource,
        tableMention('2', 'db', 'b'),
        tableMention('3', 'db', 'a'),
      ],
      null,
      'hello',
      { hostId: 0 }
    )

    // db.a mentioned twice, fetched once.
    expect(tracker.calls).toHaveLength(2)
    const tables = tracker.calls.map((url) =>
      new URL(url, 'http://localhost').searchParams.get('table')
    )
    expect(tables.sort()).toEqual(['a', 'b'])

    const a = '[Context: db.a schema]\nColumns: col_a UInt8'
    const b = '[Context: db.b schema]\nColumns: col_b UInt8'
    const r = '[Context: System resource "ZooKeeper"]'
    expect(output).toBe(`${a}\n\n${r}\n\n${b}\n\n${a}\n\nhello`)
  })
})
