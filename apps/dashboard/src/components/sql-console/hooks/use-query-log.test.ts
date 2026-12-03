import { QUERY_LOG_MAX_POLLS, queryLogRefetchInterval } from './use-query-log'
import { describe, expect, test } from 'bun:test'

const q = (state: {
  data?: unknown
  error?: unknown
  dataUpdateCount?: number
}) => ({
  state: { data: undefined, error: null, dataUpdateCount: 0, ...state },
})

describe('queryLogRefetchInterval', () => {
  test('keeps polling while the row is not flushed yet', () => {
    expect(queryLogRefetchInterval(q({ dataUpdateCount: 1 }))).toBe(3000)
  })
  test('stops once the row appears', () => {
    expect(queryLogRefetchInterval(q({ data: { query_id: 'x' } }))).toBe(false)
  })
  test('stops on error', () => {
    expect(queryLogRefetchInterval(q({ error: new Error('x') }))).toBe(false)
  })
  test('stops after the poll cap when the row never appears', () => {
    expect(
      queryLogRefetchInterval(q({ dataUpdateCount: QUERY_LOG_MAX_POLLS }))
    ).toBe(false)
  })
})
