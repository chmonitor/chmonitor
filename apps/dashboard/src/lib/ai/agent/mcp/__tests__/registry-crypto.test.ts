/**
 * Covers the fail-closed contract of MCP registry secret encryption: a secret
 * round-trips under a configured key, and every degraded state (no key, wrong
 * key, unknown payload version, malformed explicit key) throws instead of
 * silently storing or returning plaintext.
 *
 * The env save/restore follows
 * `src/lib/ai/agent/__tests__/clickhouse-agent-openrouter.test.ts`: each test
 * sets the env it needs, and `afterEach` puts the ambient values back so no
 * test depends on execution order.
 */

import {
  decryptRegistrySecret,
  encryptRegistrySecret,
} from '../registry-crypto'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'

const KEY_A = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)))
const KEY_B = btoa(String.fromCharCode(...new Uint8Array(32).fill(9)))

let savedKey: string | undefined
let savedClerk: string | undefined

beforeEach(() => {
  savedKey = process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY
  savedClerk = process.env.CLERK_SECRET_KEY
})

afterEach(() => {
  if (savedKey === undefined)
    delete process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY
  else process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY = savedKey
  if (savedClerk === undefined) delete process.env.CLERK_SECRET_KEY
  else process.env.CLERK_SECRET_KEY = savedClerk
})

function useExplicitKey(key: string | undefined) {
  if (key === undefined) delete process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY
  else process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY = key
}

function useClerkSecret(secret: string | undefined) {
  if (secret === undefined) delete process.env.CLERK_SECRET_KEY
  else process.env.CLERK_SECRET_KEY = secret
}

function b64ToBytes(b64: string): Uint8Array {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

function bytesToB64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
}

describe('MCP registry secret encryption', () => {
  test('round-trips a secret and the ciphertext is not the plaintext', async () => {
    useExplicitKey(KEY_A)
    useClerkSecret(undefined)

    const ciphertext = await encryptRegistrySecret('super-secret')
    expect(ciphertext).not.toBe('super-secret')
    expect(await decryptRegistrySecret(ciphertext)).toBe('super-secret')
  })

  test('throws for encrypt and decrypt when no key is available', async () => {
    useExplicitKey(undefined)
    useClerkSecret(undefined)

    await expect(encryptRegistrySecret('s')).rejects.toThrow(
      /encryption unavailable/
    )
    await expect(decryptRegistrySecret('AAAA')).rejects.toThrow(
      /encryption unavailable/
    )
  })

  test('rejects decryption under a different key', async () => {
    useExplicitKey(KEY_A)
    useClerkSecret(undefined)
    const ciphertext = await encryptRegistrySecret('s')

    useExplicitKey(KEY_B)
    await expect(decryptRegistrySecret(ciphertext)).rejects.toThrow()
  })

  test('rejects an unsupported payload version', async () => {
    useExplicitKey(KEY_A)
    useClerkSecret(undefined)
    const payload = b64ToBytes(await encryptRegistrySecret('s'))
    payload[0] = 0xff

    await expect(decryptRegistrySecret(bytesToB64(payload))).rejects.toThrow(
      /Unsupported encryption version/
    )
  })

  test('rejects an explicit key that is not 32 bytes', async () => {
    useExplicitKey(bytesToB64(new Uint8Array(31).fill(1)))
    useClerkSecret(undefined)

    await expect(encryptRegistrySecret('s')).rejects.toThrow(/32 bytes/)
  })

  test('a Clerk-derived key differs from the explicit key', async () => {
    useExplicitKey(KEY_A)
    useClerkSecret(undefined)
    const ciphertext = await encryptRegistrySecret('s')

    useExplicitKey(undefined)
    useClerkSecret('clerk-secret')
    await expect(decryptRegistrySecret(ciphertext)).rejects.toThrow()
  })
})
