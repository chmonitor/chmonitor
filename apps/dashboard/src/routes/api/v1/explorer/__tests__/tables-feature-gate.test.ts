/**
 * Every GET under /api/v1/explorer/* honours the `tables` feature permission,
 * as documented in docs/content/guide/features/explorer.mdx. With Clerk public
 * read on, the API middleware passes every /api/v1/* request and leaves
 * per-feature enforcement to the route.
 */
import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'

const realServerEnv = { ...(await import('@/lib/api/server-env')) }
const realClerkServer = {
  ...(await import('@clerk/tanstack-react-start/server')),
}

const envVars: Record<string, string | undefined> = {}
mock.module('cloudflare:workers', () => ({ env: envVars }))

mock.module('@/lib/api/server-env', () => ({
  bridgeClickHouseEnv: mock(() => undefined),
}))

mock.module('@clerk/tanstack-react-start/server', () => ({
  auth: async () => ({ userId: null }),
}))

import * as realClient from '@chm/clickhouse-client'

const fetchData = mock(async () => ({
  data: [],
  metadata: { queryId: '', duration: 0, rows: 0, host: '0' },
  error: null,
}))
mock.module('@chm/clickhouse-client', () => ({ ...realClient, fetchData }))

// Restore the real modules so these mocks never leak into other test files.
afterAll(() => {
  mock.module('cloudflare:workers', () => ({ env: {} }))
  mock.module('@/lib/api/server-env', () => ({ ...realServerEnv }))
  mock.module('@clerk/tanstack-react-start/server', () => ({
    ...realClerkServer,
  }))
  mock.module('@chm/clickhouse-client', () => ({ ...realClient }))
})

const { _resetAppConfigCache } = await import(
  '@/lib/feature-permissions/server'
)

type GetHandler = (ctx: { request: Request }) => Promise<Response>

const ROUTES = [
  'columns',
  'databases',
  'ddl',
  'dependencies',
  'indexes',
  'preview',
  'projections',
  'query-log',
  'skip-indexes',
  'tables',
] as const

const handlers = new Map<string, GetHandler>()
for (const name of ROUTES) {
  const mod = (await import(`../${name}`)) as {
    Route: { options: { server?: unknown } }
  }
  const fn = (mod.Route.options.server as { handlers?: { GET?: GetHandler } })
    ?.handlers?.GET
  if (!fn) throw new Error(`explorer/${name} has no GET handler`)
  handlers.set(name, fn)
}

function get(name: string): Promise<Response> {
  const handler = handlers.get(name) as GetHandler
  return handler({
    request: new Request(
      `http://x/api/v1/explorer/${name}?hostId=0&database=default&table=t`
    ),
  })
}

beforeEach(() => {
  for (const key of Object.keys(envVars)) delete envVars[key]
  envVars.CLICKHOUSE_HOST = 'http://localhost:8123'
  envVars.CLICKHOUSE_USER = 'default'
  envVars.CLICKHOUSE_PASSWORD = ''
  fetchData.mockClear()
  _resetAppConfigCache()
})

for (const name of ROUTES) {
  describe(`GET /api/v1/explorer/${name} — tables feature permission`, () => {
    test('disabled feature -> 404, query never runs', async () => {
      envVars.CHM_DISABLED_FEATURES = 'tables'
      const res = await get(name)
      expect(res.status).toBe(404)
      expect(await res.text()).toContain('FEATURE_DISABLED')
      expect(fetchData).not.toHaveBeenCalled()
    })

    test('auth-required feature + anonymous (Clerk public read) -> 401', async () => {
      envVars.CHM_AUTH_PROVIDER = 'clerk'
      envVars.CHM_CLERK_PUBLIC_READ = 'true'
      envVars.CHM_FEATURE_TABLES_ACCESS = 'authenticated'
      const res = await get(name)
      expect(res.status).toBe(401)
      expect(fetchData).not.toHaveBeenCalled()
    })

    test('unrelated feature disabled -> not gated', async () => {
      envVars.CHM_DISABLED_FEATURES = 'settings'
      const res = await get(name)
      expect([401, 404]).not.toContain(res.status)
    })
  })
}
