/**
 * Row cap on the generic data endpoint (plan 191): both GET and POST pass
 * `max_result_rows` + `result_overflow_mode: 'break'` to ClickHouse, report
 * truncation in the response metadata (same shape as the table path), and
 * honour the `CHM_TABLE_MAX_RESULT_ROWS` env override.
 *
 * The ClickHouse transport is stubbed; the route, its validators and the
 * cap helpers are real.
 */
import { afterAll, afterEach, describe, expect, mock, test } from 'bun:test'
import * as realClient from '@chm/clickhouse-client'

const mockEnv: Record<string, string> = {}

mock.module('cloudflare:workers', () => ({ env: mockEnv }))

mock.module('@/lib/cloud/reject-demo-host', () => ({
  demoHiddenUnavailable: () => ({ reason: 'demo_hidden' }),
  isDemoHostBlockedForRequest: async () => false,
}))

mock.module('@/lib/api/data/dashboard-query-validator', () => ({
  validateDashboardQuery: async () => ({ valid: true }),
}))

const fetchCalls: Array<Record<string, any>> = []
let fetchResult: Record<string, any> = {}

mock.module('@chm/clickhouse-client', () => ({
  ...realClient,
  fetchData: async (params: Record<string, any>) => {
    fetchCalls.push(params)
    return fetchResult
  },
}))

const { Route } = await import('@/routes/api/v1/data')

const handlers = (Route as any).options.server.handlers

function get(query = 'SELECT 1') {
  return handlers.GET({
    request: new Request(
      `http://x/api/v1/data?hostId=0&sql=${encodeURIComponent(query)}`
    ),
  }) as Promise<Response>
}

function post(body: Record<string, unknown>) {
  return handlers.POST({
    request: new Request('http://x/api/v1/data', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  }) as Promise<Response>
}

afterEach(() => {
  fetchCalls.length = 0
  fetchResult = {}
  delete mockEnv.CHM_TABLE_MAX_RESULT_ROWS
})

afterAll(() => {
  mock.restore()
})

describe('GET /api/v1/data row cap', () => {
  test('passes max_result_rows and result_overflow_mode to fetchData', async () => {
    fetchResult = { data: [], error: undefined, metadata: { rows: 0 } }
    const res = await get()
    expect(res.status).toBe(200)
    expect(fetchCalls).toHaveLength(1)
    expect(fetchCalls[0].clickhouse_settings.max_result_rows).toBe('10000')
    expect(fetchCalls[0].clickhouse_settings.result_overflow_mode).toBe('break')
    expect(fetchCalls[0].clickhouse_settings.readonly).toBe('1')
  })

  test('reports truncation when the result was cut', async () => {
    fetchResult = {
      data: [{ n: 1 }, { n: 2 }],
      error: undefined,
      metadata: { rows: 2, rows_before_limit_at_least: 25 },
    }
    mockEnv.CHM_TABLE_MAX_RESULT_ROWS = '2'
    const res = await get()
    const body = (await res.json()) as any
    expect(fetchCalls[0].clickhouse_settings.max_result_rows).toBe('2')
    expect(body.metadata.resultRowLimit).toBe(2)
    expect(body.metadata.resultOverflowMode).toBe('break')
    expect(body.metadata.resultRowsTruncated).toBe(true)
    expect(body.metadata.resultRowsBeforeCap).toBe(25)
  })

  test('does not report truncation for a fully returned result', async () => {
    fetchResult = {
      data: [{ n: 1 }],
      error: undefined,
      metadata: { rows: 1 },
    }
    const res = await get()
    const body = (await res.json()) as any
    expect(body.metadata.resultRowsTruncated).toBe(false)
    expect(body.metadata.resultRowsBeforeCap).toBeUndefined()
  })

  test('CHM_TABLE_MAX_RESULT_ROWS=0 disables the cap', async () => {
    fetchResult = { data: [], error: undefined, metadata: { rows: 0 } }
    mockEnv.CHM_TABLE_MAX_RESULT_ROWS = '0'
    const res = await get()
    const body = (await res.json()) as any
    expect(fetchCalls[0].clickhouse_settings.max_result_rows).toBeUndefined()
    expect(
      fetchCalls[0].clickhouse_settings.result_overflow_mode
    ).toBeUndefined()
    expect(body.metadata.resultRowLimit).toBeUndefined()
  })
})

describe('POST /api/v1/data row cap', () => {
  test('passes max_result_rows and result_overflow_mode to fetchData', async () => {
    fetchResult = { data: [], error: undefined, metadata: { rows: 0 } }
    const res = await post({ query: 'SELECT 1', hostId: 0 })
    expect(res.status).toBe(200)
    expect(fetchCalls).toHaveLength(1)
    expect(fetchCalls[0].clickhouse_settings.max_result_rows).toBe('10000')
    expect(fetchCalls[0].clickhouse_settings.result_overflow_mode).toBe('break')
    expect(fetchCalls[0].clickhouse_settings.readonly).toBe('1')
  })

  test('reports truncation and honours the env override', async () => {
    fetchResult = {
      data: [{ n: 1 }, { n: 2 }],
      error: undefined,
      metadata: { rows: 2, rows_before_limit_at_least: 40 },
    }
    mockEnv.CHM_TABLE_MAX_RESULT_ROWS = '2'
    const res = await post({ query: 'SELECT 1', hostId: 0 })
    const body = (await res.json()) as any
    expect(fetchCalls[0].clickhouse_settings.max_result_rows).toBe('2')
    expect(body.metadata.resultRowsTruncated).toBe(true)
    expect(body.metadata.resultRowsBeforeCap).toBe(40)
  })
})
