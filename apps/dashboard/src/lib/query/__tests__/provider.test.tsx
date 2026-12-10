// @ts-nocheck — bun:test spies; type-check:test has no bun mock typings
import { keepPreviousData, QueryClient } from '@tanstack/react-query'

import {
  invalidateActiveQueriesInBatches,
  REFRESH_BATCH_SIZE,
  shouldDehydrateQuery,
  shouldGlobalRefresh,
} from '../provider'
import { createQueryClient } from '../query-client'
import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { USER_CONNECTIONS_QUERY_PREFIX } from '@/lib/hooks/use-user-connections'
import { USER_SETTINGS_QUERY_KEY } from '@/lib/hooks/use-user-settings'

describe('invalidateActiveQueriesInBatches', () => {
  let queryClient: QueryClient
  let invalidateSpy: ReturnType<typeof spyOn>
  const unsubs: Array<() => void> = []

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    invalidateSpy = spyOn(queryClient, 'invalidateQueries')
  })

  afterEach(() => {
    for (const unsub of unsubs) unsub()
    unsubs.length = 0
    invalidateSpy.mockRestore()
    queryClient.clear()
  })

  async function seedActiveQueries(count: number) {
    const { QueryObserver } = await import('@tanstack/react-query')
    for (let i = 0; i < count; i++) {
      const key = ['refresh-test', i] as const
      queryClient.setQueryData(key, i)
      const observer = new QueryObserver(queryClient, {
        queryKey: key,
        queryFn: async () => i,
        staleTime: Number.POSITIVE_INFINITY,
      })
      unsubs.push(observer.subscribe(() => {}))
    }
  }

  it('invalidates each active query by exact key, never type:"active"', async () => {
    await seedActiveQueries(20)

    await invalidateActiveQueriesInBatches(queryClient, {
      batchSize: REFRESH_BATCH_SIZE,
      delayMs: 0,
    })

    type InvalidateArg = { type?: string; queryKey?: readonly unknown[] }
    const calls = invalidateSpy.mock.calls.map((c) => (c as [InvalidateArg])[0])
    expect(calls.some((arg) => arg && arg.type === 'active')).toBe(false)
    expect(invalidateSpy).toHaveBeenCalledTimes(20)

    for (let i = 0; i < 20; i++) {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: ['refresh-test', i],
        exact: true,
      })
    }

    const firstBatchKeys = calls.slice(0, REFRESH_BATCH_SIZE).map((arg) => {
      const key = arg?.queryKey ?? []
      return key[1]
    })
    expect(firstBatchKeys).toEqual([0, 1, 2, 3, 4, 5])
    expect(calls.length).toBe(20)
  })

  it('does not call invalidateQueries before the batch helper runs', () => {
    expect(invalidateSpy).not.toHaveBeenCalled()
  })
})

describe('shouldGlobalRefresh', () => {
  it('lets the global tick refresh a query that declares no cadence', () => {
    expect(shouldGlobalRefresh({})).toBe(true)
    expect(shouldGlobalRefresh({ options: {} })).toBe(true)
    expect(
      shouldGlobalRefresh({ options: { refetchInterval: undefined } })
    ).toBe(true)
  })

  it('leaves a numeric interval to the query that declared it', () => {
    expect(shouldGlobalRefresh({ options: { refetchInterval: 300_000 } })).toBe(
      false
    )
  })

  it('treats a dynamic interval function as a declared cadence', () => {
    // Visibility-aware intervals are functions; pausing returns false from
    // inside them, so the function itself must still count as declared.
    expect(
      shouldGlobalRefresh({ options: { refetchInterval: () => 30_000 } })
    ).toBe(false)
  })

  it('never auto-refreshes a query that opted out with false', () => {
    expect(shouldGlobalRefresh({ options: { refetchInterval: false } })).toBe(
      false
    )
  })
})

describe('invalidateActiveQueriesInBatches refresh reasons', () => {
  let queryClient: QueryClient
  let invalidateSpy: ReturnType<typeof spyOn>
  const unsubs: Array<() => void> = []

  beforeEach(() => {
    // The real app client on purpose: its defaults are merged into every
    // query's options, so this is what guards against a client-wide
    // refetchInterval default hiding the declared/undeclared distinction.
    queryClient = createQueryClient()
    invalidateSpy = spyOn(queryClient, 'invalidateQueries')
  })

  afterEach(() => {
    for (const unsub of unsubs) unsub()
    unsubs.length = 0
    invalidateSpy.mockRestore()
    queryClient.clear()
  })

  async function seedActiveQuery(
    key: readonly unknown[],
    options: { refetchInterval?: number | false } = {}
  ) {
    const { QueryObserver } = await import('@tanstack/react-query')
    queryClient.setQueryData(key, 1)
    const observer = new QueryObserver(queryClient, {
      queryKey: key,
      queryFn: async () => 1,
      staleTime: Number.POSITIVE_INFINITY,
      ...options,
    })
    unsubs.push(observer.subscribe(() => {}))
  }

  const invalidatedKeys = () =>
    invalidateSpy.mock.calls.map(
      (call) => (call as [{ queryKey: readonly unknown[] }])[0].queryKey
    )

  it('a timer tick refreshes only queries that declare no cadence', async () => {
    await seedActiveQuery(['default'])
    await seedActiveQuery(['slow'], { refetchInterval: 300_000 })
    await seedActiveQuery(['never'], { refetchInterval: false })

    await invalidateActiveQueriesInBatches(queryClient, {
      delayMs: 0,
      reason: 'timer',
    })

    expect(invalidatedKeys()).toEqual([['default']])
  })

  it('a manual refresh invalidates every active query', async () => {
    await seedActiveQuery(['default'])
    await seedActiveQuery(['slow'], { refetchInterval: 300_000 })
    await seedActiveQuery(['never'], { refetchInterval: false })

    await invalidateActiveQueriesInBatches(queryClient, {
      delayMs: 0,
      reason: 'manual',
    })

    expect(invalidatedKeys()).toEqual([['default'], ['slow'], ['never']])
  })
})

describe('createQueryClient default query options', () => {
  // These defaults are the mechanism behind "cached data on navigation":
  // gcTime keeps a page's data alive between visits, staleTime avoids a
  // refetch (and thus a possible loading state) on a quick revisit, and
  // placeholderData keeps prior data on screen during in-place key changes.
  // Assert the intent so a regression that reintroduces the revisit flash
  // (e.g. resetting staleTime to a few seconds) fails here.

  it('treats cached data as fresh for 30s so quick revisits skip the refetch', () => {
    const queries = createQueryClient().getDefaultOptions().queries
    expect(queries?.staleTime).toBe(30_000)
  })

  it('uses keepPreviousData so in-place key changes never blank to a skeleton', () => {
    const queries = createQueryClient().getDefaultOptions().queries
    expect(queries?.placeholderData).toBe(keepPreviousData)
  })

  it('retains inactive query data for 30 min so navigation revisits render from cache', () => {
    const queries = createQueryClient().getDefaultOptions().queries
    expect(queries?.gcTime).toBe(30 * 60_000)
  })

  it('does not refetch on window focus', () => {
    const queries = createQueryClient().getDefaultOptions().queries
    expect(queries?.refetchOnWindowFocus).toBe(false)
  })
})

describe('shouldDehydrateQuery persistence exclusions', () => {
  const q = (key: readonly unknown[], status = 'success') => ({
    state: { status },
    queryKey: key,
  })

  it('persists ordinary successful server-state queries', () => {
    expect(shouldDehydrateQuery(q(['/api/v1/charts/query-count']))).toBe(true)
  })

  it('never persists pending or errored queries', () => {
    expect(shouldDehydrateQuery(q(['/api/v1/hosts'], 'pending'))).toBe(false)
    expect(shouldDehydrateQuery(q(['/api/v1/hosts'], 'error'))).toBe(false)
  })

  it('never persists per-user connections, which would leak across accounts', () => {
    expect(shouldDehydrateQuery(q([USER_CONNECTIONS_QUERY_PREFIX, 0]))).toBe(
      false
    )
  })

  // user-settings is a *view* of the `clickhouse-monitor-user-settings`
  // localStorage key, not of server state. It is configured with
  // staleTime: Infinity + refetchOnMount: false because there is nothing to
  // revalidate against — so if a copy were persisted here it would rehydrate
  // and win permanently, and the real store would never be read again. Keeping
  // it out of the persisted cache is what preserves the single source of truth.
  it('never persists user-settings, so localStorage stays authoritative', () => {
    expect(shouldDehydrateQuery(q(USER_SETTINGS_QUERY_KEY))).toBe(false)
  })

  it('persists compact PeerDB list/peers queries for a fast first paint', () => {
    expect(
      shouldDehydrateQuery(q(['peerdb', '/mirrors/list', 'GET', '', '']))
    ).toBe(true)
    expect(
      shouldDehydrateQuery(q(['peerdb', '/peers/list', 'GET', '', '']))
    ).toBe(true)
  })

  it('skips bulky per-mirror PeerDB payloads (status/batches/logs)', () => {
    expect(
      shouldDehydrateQuery(q(['peerdb', '/mirrors/status', 'POST', '{}', '']))
    ).toBe(false)
    expect(
      shouldDehydrateQuery(
        q(['peerdb', '/mirrors/cdc/batches', 'POST', '{}', ''])
      )
    ).toBe(false)
    expect(
      shouldDehydrateQuery(q(['peerdb', '/mirrors/logs', 'POST', '{}', '']))
    ).toBe(false)
    expect(
      shouldDehydrateQuery(
        q(['peerdb', '/mirrors/cdc/table_total_counts/orders', 'GET', '', ''])
      )
    ).toBe(false)
  })
})
