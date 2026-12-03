/**
 * One redirect rule for every PeerDB route (#4412): the operator-set
 * PEERDB_API_URL follows redirects (an http-to-https hop keeps working); a URL
 * a user saved on a connection (`?connection=<id>`) refuses them.
 */
import type { PeerDBUpstreamConfig } from '@/lib/peerdb/peerdb-auth'

import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  mock,
  test,
} from 'bun:test'

const envBindings: Record<string, string | undefined> = {}
mock.module('cloudflare:workers', () => ({ env: envBindings }))

const BASE_URL = 'http://peerdb.test:8113'
mock.module('@/lib/peerdb/resolve-request-config', () => ({
  PEERDB_CONNECTION_PARAM: 'connection',
  // Mirrors the real resolver: only the operator (no ?connection) follows.
  resolvePeerDBRequestConfig: async (
    request: Request
  ): Promise<PeerDBUpstreamConfig> => ({
    baseUrl: BASE_URL,
    followRedirects: !new URL(request.url).searchParams.get('connection'),
  }),
}))

afterAll(() => {
  mock.module('cloudflare:workers', () => ({ env: {} }))
})

type GetHandler = (ctx: { request: Request }) => Promise<Response>
function getHandler(route: { options: { server?: unknown } }): GetHandler {
  return (route.options.server as { handlers: { GET: GetHandler } }).handlers
    .GET
}

const proxy = (await import('../$')).__handleForTests
const status = getHandler((await import('../../peerdb-status')).Route)
const metrics = getHandler((await import('../../peerdb-metrics')).Route)
const logPatterns = getHandler((await import('../log-patterns')).Route)

const realFetch = globalThis.fetch
let urls: string[] = []

/** Answers http://peerdb.test with a 301 to https; the https host serves JSON. */
function redirectingFetch(): typeof fetch {
  const impl = async (
    input: unknown,
    init?: RequestInit
  ): Promise<Response> => {
    const url = String(input)
    urls.push(url)
    if (url.startsWith('http://peerdb.test')) {
      const redirect = new Response(null, {
        status: 301,
        headers: { Location: url.replace('http://', 'https://') },
      })
      // A real fetch follows only when asked to.
      if (init?.redirect === 'follow')
        return impl(url.replace('http://', 'https://'), init)
      return redirect
    }
    return Response.json({ version: 'v0', mirrors: [] })
  }
  return impl as typeof fetch
}

beforeEach(() => {
  urls = []
  envBindings.PEERDB_API_URL = 'http://peerdb.test:8113'
  globalThis.fetch = redirectingFetch()
})
afterEach(() => {
  globalThis.fetch = realFetch
  delete envBindings.PEERDB_API_URL
})

const OPERATOR = 'http://localhost'
const SAVED = 'http://localhost'

describe('proxy /api/v1/peerdb/*', () => {
  test('operator URL + 301 is followed', async () => {
    const res = await proxy(
      'GET',
      new Request(`${OPERATOR}/api/v1/peerdb/version`),
      'version'
    )
    expect(res.status).toBe(200)
    expect(urls[urls.length - 1]).toStartWith('https://')
  })
  test('saved URL + 301 is refused', async () => {
    const res = await proxy(
      'GET',
      new Request(`${SAVED}/api/v1/peerdb/version?connection=c1`),
      'version'
    )
    expect(res.status).toBe(502)
    expect(urls.every((u) => u.startsWith('http://'))).toBe(true)
  })
})

describe('GET /api/v1/peerdb-status', () => {
  test('operator URL + 301 is followed', async () => {
    const res = await status({
      request: new Request(`${OPERATOR}/api/v1/peerdb-status`),
    })
    const body = (await res.json()) as { data: { state: string } }
    expect(body.data.state).toBe('connected')
  })
  test('saved URL + 301 is refused', async () => {
    const res = await status({
      request: new Request(`${SAVED}/api/v1/peerdb-status?connection=c1`),
    })
    const body = (await res.json()) as { data: { state: string } }
    expect(body.data.state).not.toBe('connected')
    expect(urls.every((u) => u.startsWith('http://'))).toBe(true)
  })
})

describe('GET /api/v1/peerdb-metrics', () => {
  test('operator URL + 301 is followed', async () => {
    // Jump past the env-wide response cache so a warm entry from another
    // test file cannot hide the upstream call.
    const realNow = Date.now
    Date.now = () => realNow() + 10 * 60_000
    try {
      const res = await metrics({
        request: new Request(`${OPERATOR}/api/v1/peerdb-metrics`),
      })
      expect(res.status).toBe(200)
      expect(urls.some((u) => u.startsWith('https://'))).toBe(true)
    } finally {
      Date.now = realNow
    }
  })
  test('saved URL + 301 is refused', async () => {
    const res = await metrics({
      request: new Request(`${SAVED}/api/v1/peerdb-metrics?connection=c1`),
    })
    expect(res.status).toBe(502)
    expect(urls.every((u) => u.startsWith('http://'))).toBe(true)
  })
})

describe('GET /api/v1/peerdb/log-patterns', () => {
  test('operator URL + 301 is followed', async () => {
    const res = await logPatterns({
      request: new Request(`${OPERATOR}/api/v1/peerdb/log-patterns?window=1h`),
    })
    expect(res.status).toBe(200)
    expect(urls.some((u) => u.startsWith('https://'))).toBe(true)
  })
  test('saved URL + 301 is refused', async () => {
    const res = await logPatterns({
      request: new Request(
        `${SAVED}/api/v1/peerdb/log-patterns?window=1h&connection=c1`
      ),
    })
    expect(res.status).not.toBe(200)
    expect(urls.every((u) => u.startsWith('http://'))).toBe(true)
  })
})
