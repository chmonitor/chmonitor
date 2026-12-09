import {
  __resetApiKeyRevocationForTests,
  type ApiKeyRevocationStore,
  configureApiKeyRevocationStore,
  isApiKeyRevoked,
} from './api-key-revocation'
import { afterEach, describe, expect, it } from 'bun:test'

/** In-memory double that records every lookup. */
function memoryStore(revoked: Set<string>): {
  store: ApiKeyRevocationStore
  calls: string[]
} {
  const calls: string[] = []
  return {
    calls,
    store: {
      async isRevoked(jti: string): Promise<boolean> {
        calls.push(jti)
        return revoked.has(jti)
      },
    },
  }
}

afterEach(() => {
  __resetApiKeyRevocationForTests()
})

describe('isApiKeyRevoked', () => {
  it('returns true for a revoked key', async () => {
    const { store } = memoryStore(new Set(['revoked-jti']))
    configureApiKeyRevocationStore(store)
    expect(await isApiKeyRevoked('revoked-jti')).toBe(true)
  })

  it('returns false for a key that is not revoked', async () => {
    const { store } = memoryStore(new Set())
    configureApiKeyRevocationStore(store)
    expect(await isApiKeyRevoked('live-jti')).toBe(false)
  })

  it('fails open when no store is configured', async () => {
    configureApiKeyRevocationStore(null)
    expect(await isApiKeyRevoked('any-jti')).toBe(false)
  })

  it('caches a decision for 10s and refreshes after it expires', async () => {
    const { store, calls } = memoryStore(new Set(['jti-1']))
    configureApiKeyRevocationStore(store)

    expect(await isApiKeyRevoked('jti-1', 1_000)).toBe(true)
    // Inside the window: served from cache, no second lookup.
    expect(await isApiKeyRevoked('jti-1', 5_000)).toBe(true)
    expect(calls).toEqual(['jti-1'])

    // Past the window: looked up again.
    expect(await isApiKeyRevoked('jti-1', 11_001)).toBe(true)
    expect(calls).toEqual(['jti-1', 'jti-1'])
  })

  it('fails open when the store throws, without caching the error', async () => {
    let fail = true
    configureApiKeyRevocationStore({
      async isRevoked(): Promise<boolean> {
        if (fail) throw new Error('d1 unavailable')
        return true
      },
    })
    expect(await isApiKeyRevoked('jti-err')).toBe(false)

    // Recovery is immediate: the error was not cached.
    fail = false
    expect(await isApiKeyRevoked('jti-err')).toBe(true)
  })

  it('treats a legacy token without jti as not revoked', async () => {
    const { store, calls } = memoryStore(new Set())
    configureApiKeyRevocationStore(store)
    expect(await isApiKeyRevoked('')).toBe(false)
    expect(calls).toEqual([])
  })
})
