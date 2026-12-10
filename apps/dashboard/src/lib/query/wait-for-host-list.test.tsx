/**
 * A custom host (negative hostId) is resolved from the merged host list, so it
 * must not be queried before that list settles. While the list is loading the
 * negative id is not in it, resolve-host-fetch falls back to the server-host
 * URL (`?hostId=-1000`), and the API answers 400. Browser connections then
 * refetch because their connection id enters the key; a database connection's
 * key never changes, so it would stay errored until the next poll.
 *
 * happy-dom + react-dom/client, with a mutable useMergedHosts() stand-in.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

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

interface TestHost {
  id: number
  name: string
  host: string
  source: 'env' | 'demo' | 'browser' | 'database'
  engine: 'clickhouse'
  connectionId?: string
}

const requests: string[] = []

// Mutable stand-in for useMergedHosts(): starts loading with an empty list,
// then settles with the saved database connection.
const hostList: {
  hosts: TestHost[]
  isLoading: boolean
  getConnectionByHostId: (hostId: number) => { id: string } | null
} = {
  hosts: [],
  isLoading: true,
  getConnectionByHostId: () => null,
}

mock.module('@/lib/swr/api-fetch', () => ({
  apiFetch: async (url: string) => {
    requests.push(url)
    return new Response(JSON.stringify({ data: [], metadata: {} }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  },
}))

mock.module('@/lib/swr/use-merged-hosts', () => ({
  isServerHost: (source: string) => source === 'env' || source === 'demo',
  useMergedHosts: () => hostList,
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
  mock.restore()
  requests.length = 0
  hostList.hosts = []
  hostList.isLoading = true
  document.body.replaceChildren()
})

async function mount(render: (version: number) => ReactElement) {
  const { act } = await import('react')
  const { createRoot } = await import('react-dom/client')
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  // `version` forces a real re-render after mutating `hostList` (the mocked
  // hook has no subscription of its own).
  const show = async (version: number) => {
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          {render(version)}
        </QueryClientProvider>
      )
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 25))
    })
  }
  const cleanup = async () => {
    await act(async () => root.unmount())
    container.remove()
  }
  return { show, cleanup }
}

function settleHostList() {
  hostList.hosts = [
    {
      id: -1000,
      name: 'Saved DB',
      host: 'http://db',
      source: 'database',
      engine: 'clickhouse',
      connectionId: 'conn-1',
    },
  ]
  hostList.isLoading = false
}

describe('custom-host queries wait for the host list', () => {
  test('useChartData does not request a custom host until the host list resolves', async () => {
    const { useChartData } = await import('./use-chart-data')
    function Probe({ version }: { version: number }) {
      const { hasData } = useChartData({
        chartName: 'query-count',
        hostId: -1000,
        refreshInterval: 0,
      })
      return <output>{`v${version} hasData=${String(hasData)}`}</output>
    }
    const m = await mount((version) => <Probe version={version} />)
    try {
      await m.show(0)
      // RED today: the unresolved negative id falls back to the server-host
      // URL and requests /api/v1/charts/query-count?hostId=-1000.
      expect(requests).toEqual([])

      settleHostList()
      await m.show(1)
      expect(requests).toEqual(['/api/v1/user-connections/charts/query-count'])
    } finally {
      await m.cleanup()
    }
  })

  test('useTableData does not request a custom host until the host list resolves', async () => {
    const { useTableData } = await import('./use-table-data')
    function Probe({ version }: { version: number }) {
      const { hasData } = useTableData('running-queries', -1000, undefined, 0)
      return <output>{`v${version} hasData=${String(hasData)}`}</output>
    }
    const m = await mount((version) => <Probe version={version} />)
    try {
      await m.show(0)
      // RED today: requests /api/v1/tables/running-queries?hostId=-1000.
      expect(requests).toEqual([])

      settleHostList()
      await m.show(1)
      expect(requests).toEqual([
        '/api/v1/user-connections/tables/running-queries',
      ])
    } finally {
      await m.cleanup()
    }
  })
})
