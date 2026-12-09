import {
  deriveSecretsKey,
  isSecretsEncryptionConfigured,
  openSecret,
  sealSecret,
} from './at-rest'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'

const KEY_ENV = 'CHM_USER_CONNECTIONS_ENCRYPTION_KEY'
const CLERK_ENV = 'CLERK_SECRET_KEY'

function base64Bytes(fill: number): string {
  const bytes = new Uint8Array(32).fill(fill)
  return btoa(String.fromCharCode(...bytes))
}

let savedKey: string | undefined
let savedClerk: string | undefined

beforeEach(() => {
  savedKey = process.env[KEY_ENV]
  savedClerk = process.env[CLERK_ENV]
  delete process.env[KEY_ENV]
  delete process.env[CLERK_ENV]
})

afterEach(() => {
  if (savedKey === undefined) delete process.env[KEY_ENV]
  else process.env[KEY_ENV] = savedKey
  if (savedClerk === undefined) delete process.env[CLERK_ENV]
  else process.env[CLERK_ENV] = savedClerk
})

describe('secrets/at-rest', () => {
  test('round-trips a secret when a key is configured', async () => {
    process.env[KEY_ENV] = base64Bytes(0)
    const sealed = await sealSecret('bot-token-123')
    expect(sealed.startsWith('v1:')).toBe(true)
    expect(sealed).not.toContain('bot-token-123')
    expect(await openSecret(sealed)).toBe('bot-token-123')
  })

  test('without a key it stores a plain: marker and still opens', async () => {
    expect(isSecretsEncryptionConfigured()).toBe(false)
    expect(await deriveSecretsKey()).toBeNull()
    const stored = await sealSecret('api-key')
    expect(stored).toBe('plain:api-key')
    expect(await openSecret(stored)).toBe('api-key')
  })

  test('a plain: value opens without a key', async () => {
    process.env[KEY_ENV] = base64Bytes(0)
    expect(await openSecret('plain:unsealed')).toBe('unsealed')
  })

  test('a legacy un-prefixed value passes through unchanged', async () => {
    process.env[KEY_ENV] = base64Bytes(0)
    expect(await openSecret('legacy-raw-token')).toBe('legacy-raw-token')
  })

  test('opening with the wrong key rejects', async () => {
    process.env[KEY_ENV] = base64Bytes(0)
    const sealed = await sealSecret('secret-under-key-a')
    process.env[KEY_ENV] = base64Bytes(1)
    await expect(openSecret(sealed)).rejects.toThrow()
  })

  test('a sealed value with no key available rejects instead of returning ciphertext', async () => {
    process.env[KEY_ENV] = base64Bytes(0)
    const sealed = await sealSecret('secret')
    delete process.env[KEY_ENV]
    await expect(openSecret(sealed)).rejects.toThrow(/encryption unavailable/)
  })

  test('a bad version byte rejects', async () => {
    process.env[KEY_ENV] = base64Bytes(0)
    // version 2 + 12-byte iv + one ciphertext byte
    const payload = new Uint8Array(1 + 12 + 1)
    payload[0] = 2
    const stored = `v1:${btoa(String.fromCharCode(...payload))}`
    await expect(openSecret(stored)).rejects.toThrow(
      'Unsupported encryption version'
    )
  })

  test('isSecretsEncryptionConfigured follows the key sources', () => {
    expect(isSecretsEncryptionConfigured()).toBe(false)
    process.env[CLERK_ENV] = 'sk_test'
    expect(isSecretsEncryptionConfigured()).toBe(true)
    delete process.env[CLERK_ENV]
    process.env[KEY_ENV] = base64Bytes(0)
    expect(isSecretsEncryptionConfigured()).toBe(true)
  })
})
