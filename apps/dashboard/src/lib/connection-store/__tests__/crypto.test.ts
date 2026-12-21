import { decryptCredentials, encryptCredentials } from '../crypto'
import { afterEach, beforeEach, describe, expect, it } from 'bun:test'

describe('connection-store crypto', () => {
  const originalKey = process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY

  beforeEach(() => {
    // 32 zero bytes, base64
    process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY =
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
  })

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY
    } else {
      process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY = originalKey
    }
  })

  it('round-trips credentials', async () => {
    const input = {
      host: 'https://clickhouse.example.com:8443',
      user: 'default',
      password: 'secret',
    }
    const encrypted = await encryptCredentials(input)
    const decrypted = await decryptCredentials(encrypted)
    expect(decrypted).toEqual(input)
  })

  // Envelope v2 (Postgres): the credential JSON gains kind/port/database/sslmode.
  it('round-trips a v2 Postgres envelope', async () => {
    const input = {
      kind: 'postgres' as const,
      host: 'db.example.com',
      user: 'postgres',
      password: 'secret',
      port: 5432,
      database: 'app',
      sslmode: 'require',
    }
    const encrypted = await encryptCredentials(input)
    const decrypted = await decryptCredentials(encrypted)
    expect(decrypted).toEqual(input)
  })

  // PeerDB monitoring link: the optional peerdb* fields round-trip inside the
  // encrypted envelope (they are the only home for the secret).
  it('round-trips an envelope with a PeerDB link (bearer)', async () => {
    const input = {
      host: 'https://clickhouse.example.com:8443',
      user: 'default',
      password: 'secret',
      peerdbApiUrl: 'https://peerdb.example.com/api',
      peerdbAuthScheme: 'bearer' as const,
      peerdbAuthSecret: 'tok_abc123',
    }
    const encrypted = await encryptCredentials(input)
    const decrypted = await decryptCredentials(encrypted)
    expect(decrypted).toEqual(input)
  })

  it('round-trips an envelope with a PeerDB link and no secret (open)', async () => {
    const input = {
      host: 'https://clickhouse.example.com:8443',
      user: 'default',
      password: 'secret',
      peerdbApiUrl: 'http://localhost:8113',
    }
    const encrypted = await encryptCredentials(input)
    const decrypted = await decryptCredentials(encrypted)
    expect(decrypted).toEqual(input)
    expect(decrypted.peerdbAuthSecret).toBeUndefined()
  })

  // Back-compat: a v1 payload (no `kind`) still decrypts, and its absent `kind`
  // is what lets every reader treat legacy rows as ClickHouse.
  it('decrypts a v1 payload with no kind (reads back as ClickHouse)', async () => {
    const v1 = {
      host: 'https://clickhouse.example.com:8443',
      user: 'default',
      password: 'secret',
    }
    const encrypted = await encryptCredentials(v1)
    const decrypted = await decryptCredentials(encrypted)
    expect(decrypted.kind).toBeUndefined()
    expect(decrypted).toEqual(v1)
  })

  // --- Failure branches -----------------------------------------------------
  // A bad envelope must throw, never return partial data, and the thrown
  // message must not carry key or plaintext material.

  const KEY_A = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
  const KEY_B = Buffer.alloc(32, 1).toString('base64')

  const SECRET_INPUT = {
    host: 'https://clickhouse.example.com:8443',
    user: 'default',
    password: 'plaintext-credential-marker',
  }

  const decodeEnvelope = (s: string) =>
    Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
  const encodeEnvelope = (bytes: Uint8Array) =>
    btoa(String.fromCharCode(...bytes))

  /** The rejected promise's message, failing the test if it resolves. */
  async function caughtMessage(promise: Promise<unknown>): Promise<string> {
    try {
      await promise
    } catch (err) {
      return err instanceof Error ? err.message : String(err)
    }
    throw new Error('expected the promise to reject')
  }

  /** No key, plaintext or envelope material may appear in an error message. */
  function expectNoSecretLeak(message: string, envelope: string) {
    expect(message).not.toContain(SECRET_INPUT.password)
    expect(message).not.toContain('clickhouse.example.com')
    expect(message).not.toContain(KEY_A)
    expect(message).not.toContain(envelope)
  }

  it('rejects an unknown envelope version without leaking material', async () => {
    const envelope = await encryptCredentials(SECRET_INPUT)
    const bytes = decodeEnvelope(envelope)
    bytes[0] = 2

    const message = await caughtMessage(
      decryptCredentials(encodeEnvelope(bytes))
    )

    expect(message).toContain('Unsupported encryption version')
    expectNoSecretLeak(message, envelope)
  })

  it('rejects a tampered ciphertext (AES-GCM auth failure)', async () => {
    const envelope = await encryptCredentials(SECRET_INPUT)
    const bytes = decodeEnvelope(envelope)
    bytes[bytes.length - 1] ^= 0xff

    const message = await caughtMessage(
      decryptCredentials(encodeEnvelope(bytes))
    )

    expectNoSecretLeak(message, envelope)
  })

  it('rejects a tampered IV (AES-GCM auth failure)', async () => {
    const envelope = await encryptCredentials(SECRET_INPUT)
    const bytes = decodeEnvelope(envelope)
    bytes[1] ^= 0xff

    const message = await caughtMessage(
      decryptCredentials(encodeEnvelope(bytes))
    )

    expectNoSecretLeak(message, envelope)
  })

  it('rejects decryption with a rotated key, while the original key still round-trips', async () => {
    const envelope = await encryptCredentials(SECRET_INPUT)

    process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY = KEY_B
    const message = await caughtMessage(decryptCredentials(envelope))
    expectNoSecretLeak(message, envelope)

    process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY = KEY_A
    expect(await decryptCredentials(envelope)).toEqual(SECRET_INPUT)
  })

  it('rejects a truncated envelope', async () => {
    const envelope = await encryptCredentials(SECRET_INPUT)
    const bytes = decodeEnvelope(envelope)

    // Version plus a partial IV.
    await expect(
      decryptCredentials(encodeEnvelope(bytes.slice(0, 5)))
    ).rejects.toThrow()
    // Version and IV, but no ciphertext or auth tag.
    await expect(
      decryptCredentials(encodeEnvelope(bytes.slice(0, 13)))
    ).rejects.toThrow()
    // No version byte at all.
    await expect(decryptCredentials('')).rejects.toThrow()
  })
})
