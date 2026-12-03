/**
 * Switching host A → B must not render A's rows under B. The chart/table
 * hooks keep previous data as a placeholder across key changes; that
 * placeholder must stay scoped to the same host. happy-dom + react-dom/client.
 */

import {
  keepPreviousData,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'

import type { ReactElement } from 'react'

import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  mock,
  test,
} from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

const pending = new Set<() => void>()

mock.module('@/lib/swr/api-fetch', () => ({
  apiFetch: async (url: string) => {
    const params = new URL(url, 'http://x').searchParams
    const hostId = params.get('hostId') ?? params.get('host')
    if (hostId === '0') {
      // One payload carrying every hook's wire shape (all rows are host A).
      return new Response(
        JSON.stringify({
          data: [{ host: 'A', value: 42 }],
          metadata: {},
          success: true,
          checks: { chk: { data: [{ host: 'A' }] } },
          states: [{ host: 'A' }],
          events: [{ host: 'A' }],
          insights: [{ key: 'A', severity: 'info' }],
          count: 1,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    }
    await new Promise<void>((resolve) => pending.add(resolve))
    return new Response(JSON.stringify({ error: 'refused' }), { status: 503 })
  },
}))

mock.module('@/lib/swr/use-merged-hosts', () => ({
  isServerHost: () => true,
  useMergedHosts: () => ({
    hosts: [
      { id: 0, name: 'A', host: 'http://a', source: 'env' },
      { id: 1, name: 'B', host: 'http://b', source: 'env' },
    ],
    getConnectionByHostId: () => null,
  }),
}))

beforeAll(() => {
  GlobalRegistrator.register()
  ;(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
})

afterAll(async () => {
  await GlobalRegistrator.unregister()
})

afterEach(() => {
  for (const resolve of pending) resolve()
  pending.clear()
  document.body.replaceChildren()
})

async function mount(render: (hostId: number) => ReactElement) {
  const { act } = await import('react')
  const { createRoot } = await import('react-dom/client')
  const queryClient = new QueryClient({
    // Mirror query-client.ts: the app-wide default keeps previous data.
    defaultOptions: {
      queries: { retry: false, placeholderData: keepPreviousData },
    },
  })
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const show = async (hostId: number) => {
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          {render(hostId)}
        </QueryClientProvider>
      )
    })
    for (let i = 0; i < 20; i++) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
      })
      if (!container.textContent?.includes('loading')) break
    }
    return container.textContent ?? ''
  }
  const cleanup = async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
  }
  return { show, cleanup }
}

describe('host switch keeps placeholder data scoped to the host', () => {
  test('useChartData drops host A rows once hostId becomes B', async () => {
    const { useChartData } = await import('./use-chart-data')
    function Probe({ hostId }: { hostId: number }) {
      const { data, hasData, isLoading } = useChartData<{ host: string }>({
        chartName: 'query-count',
        hostId,
        refreshInterval: 0,
      })
      return (
        <output>
          {isLoading ? 'loading' : 'idle'} hasData={String(hasData)}{' '}
          {data.map((row) => row.host).join(',')}
        </output>
      )
    }
    const m = await mount((hostId) => <Probe hostId={hostId} />)
    try {
      const a = await m.show(0)
      expect(a).toContain('hasData=true')
      expect(a).toContain('A')

      const b = await m.show(1)
      expect(b).toContain('loading')
      expect(b).not.toContain('A')
      expect(b).toContain('hasData=false')
    } finally {
      await m.cleanup()
    }
  })

  test('useTableData drops host A rows once hostId becomes B', async () => {
    const { useTableData } = await import('./use-table-data')
    function Probe({ hostId }: { hostId: number }) {
      const { data, hasData, isLoading } = useTableData<{ host: string }>(
        'running-queries',
        hostId,
        undefined,
        0
      )
      return (
        <output>
          {isLoading ? 'loading' : 'idle'} hasData={String(hasData)}{' '}
          {data.map((row) => row.host).join(',')}
        </output>
      )
    }
    const m = await mount((hostId) => <Probe hostId={hostId} />)
    try {
      const a = await m.show(0)
      expect(a).toContain('hasData=true')
      expect(a).toContain('A')

      const b = await m.show(1)
      expect(b).toContain('loading')
      expect(b).not.toContain('A')
      expect(b).toContain('hasData=false')
    } finally {
      await m.cleanup()
    }
  })

  test('same host, new time range still keeps the previous rows', async () => {
    const { useChartData } = await import('./use-chart-data')
    function Probe({ lastHours }: { lastHours: number }) {
      const { data } = useChartData<{ host: string }>({
        chartName: 'query-count',
        hostId: 0,
        lastHours,
        refreshInterval: 0,
      })
      return <output>{data.map((row) => row.host).join(',')}</output>
    }
    const m = await mount((lastHours) => <Probe lastHours={lastHours} />)
    try {
      expect(await m.show(24)).toContain('A')
      expect(await m.show(168)).toContain('A')
    } finally {
      await m.cleanup()
    }
  })

  const hostSwitchCases: Array<[string, string]> = [
    ['useHealthChecks', 'health'],
    ['useAlertState', 'state'],
    ['useAlertHistory', 'history'],
    ['useTopology', 'topology'],
    ['useInsights', 'insights'],
  ]

  for (const [name, kind] of hostSwitchCases) {
    test(`${name} drops host A data once hostId becomes B`, async () => {
      async function load(): Promise<(hostId: number) => [boolean, string]> {
        switch (kind) {
          case 'health': {
            const { useHealthChecks } = await import(
              '@/components/health/use-health-checks'
            )
            return (hostId) => {
              const r = useHealthChecks(['chk'], hostId)
              return [r.isLoading, r.results.chk?.data.length ? 'A' : '']
            }
          }
          case 'state': {
            const { useAlertState } = await import(
              '@/components/health/use-alert-state'
            )
            return (hostId) => {
              const r = useAlertState(hostId)
              return [r.isLoading, r.states.length > 0 ? 'A' : '']
            }
          }
          case 'history': {
            const { useAlertHistory } = await import(
              '@/components/health/use-alert-history'
            )
            return (hostId) => {
              const r = useAlertHistory({ hostId })
              return [r.isLoading, r.events.length > 0 ? 'A' : '']
            }
          }
          case 'topology': {
            const { useTopology } = await import(
              '@/components/cluster-topology/use-topology'
            )
            return (hostId) => {
              const r = useTopology(hostId)
              return [r.isLoading, r.topology ? 'A' : '']
            }
          }
          default: {
            const { useInsights } = await import('./use-insights')
            return (hostId) => {
              const r = useInsights(hostId)
              return [r.isLoading, r.insights.map((i) => i.key).join(',')]
            }
          }
        }
      }
      const useProbe = await load()
      function Probe({ hostId }: { hostId: number }) {
        const [isLoading, text] = useProbe(hostId)
        return (
          <output>
            {isLoading ? 'loading' : 'idle'} [{text}]
          </output>
        )
      }
      const m = await mount((hostId) => <Probe hostId={hostId} />)
      try {
        expect(await m.show(0)).toContain('[A')
        const b = await m.show(1)
        expect(b).toContain('loading')
        expect(b).not.toContain('A')
      } finally {
        await m.cleanup()
      }
    })
  }
})
