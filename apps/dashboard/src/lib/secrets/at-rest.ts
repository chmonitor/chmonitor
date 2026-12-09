/**
 * At-rest encryption for alerting secrets: alert-channel API keys/bot tokens,
 * alert-route destination secrets, and outbound-webhook HMAC signing keys.
 *
 * Same envelope and key material as `connection-store/crypto.ts` and
 * `ai/agent/mcp/registry-crypto.ts`, domain-separated by a distinct salt so the
 * features never share a derived key. Stored forms:
 *
 *   v1:<base64(version | iv | ciphertext)>   AES-256-GCM sealed
 *   plain:<value>                            no key configured (OSS default)
 *   <value>                                  legacy row written before sealing
 *
 * A deployment with no key still works: writes carry the `plain:` marker and
 * reads accept every form. Once a key exists the next write seals the value.
 */

const ALGORITHM = 'AES-GCM'
const IV_LENGTH = 12
const VERSION = 1

const SEALED_PREFIX = 'v1:'
const PLAIN_PREFIX = 'plain:'

function readEnv(key: string): string | undefined {
  if (typeof process !== 'undefined' && process.env?.[key]) {
    return process.env[key]
  }
  return undefined
}

// AES-256 key material, in priority order (identical to user-connections):
//   1. CHM_USER_CONNECTIONS_ENCRYPTION_KEY — optional dedicated key (32 bytes,
//      base64), shared with the other at-rest features so operators provision
//      one key.
//   2. Derived from CLERK_SECRET_KEY via SHA-256. Cloud deployments have Clerk
//      configured whenever these stores run; OSS without it falls back to the
//      `plain:` marker.
// The salt is domain-separated (`chm:alerting-secrets:`) from the other
// features' derivations.
export async function deriveSecretsKey(): Promise<CryptoKey | null> {
  const explicit = readEnv('CHM_USER_CONNECTIONS_ENCRYPTION_KEY')
  if (explicit) {
    const raw = Uint8Array.from(atob(explicit.trim()), (c) => c.charCodeAt(0))
    if (raw.length !== 32) {
      throw new Error(
        'CHM_USER_CONNECTIONS_ENCRYPTION_KEY must be 32 bytes (base64-encoded)'
      )
    }
    return crypto.subtle.importKey('raw', raw, { name: ALGORITHM }, false, [
      'encrypt',
      'decrypt',
    ])
  }

  const clerkSecret = readEnv('CLERK_SECRET_KEY')
  if (!clerkSecret) return null
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`chm:alerting-secrets:v1:${clerkSecret}`)
  )
  return crypto.subtle.importKey('raw', digest, { name: ALGORITHM }, false, [
    'encrypt',
    'decrypt',
  ])
}

/** True when a key is available (dedicated key or Clerk). */
export function isSecretsEncryptionConfigured(): boolean {
  return Boolean(
    readEnv('CHM_USER_CONNECTIONS_ENCRYPTION_KEY') ||
      readEnv('CLERK_SECRET_KEY')
  )
}

/**
 * Seal one secret for storage. With no key configured returns `plain:<value>`
 * so an OSS deployment keeps working; the value is re-sealed on its next write
 * once a key exists.
 */
export async function sealSecret(plain: string): Promise<string> {
  const key = await deriveSecretsKey()
  if (!key) return `${PLAIN_PREFIX}${plain}`

  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH))
  const plaintext = new TextEncoder().encode(plain)
  const ciphertext = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv },
    key,
    plaintext
  )

  const payload = new Uint8Array(1 + IV_LENGTH + ciphertext.byteLength)
  payload[0] = VERSION
  payload.set(iv, 1)
  payload.set(new Uint8Array(ciphertext), 1 + IV_LENGTH)

  return `${SEALED_PREFIX}${btoa(String.fromCharCode(...payload))}`
}

/**
 * Open a stored secret: `v1:` decrypts, `plain:` strips the marker, and a
 * legacy un-prefixed value is returned as-is. Throws when a sealed value is
 * read without a key or with the wrong key — never silently degrades to
 * ciphertext.
 */
export async function openSecret(stored: string): Promise<string> {
  if (stored.startsWith(PLAIN_PREFIX)) {
    return stored.slice(PLAIN_PREFIX.length)
  }
  if (!stored.startsWith(SEALED_PREFIX)) return stored

  const key = await deriveSecretsKey()
  if (!key) {
    throw new Error(
      'Alerting secret encryption unavailable: set CLERK_SECRET_KEY (or CHM_USER_CONNECTIONS_ENCRYPTION_KEY)'
    )
  }

  const payload = Uint8Array.from(
    atob(stored.slice(SEALED_PREFIX.length)),
    (c) => c.charCodeAt(0)
  )
  if (payload[0] !== VERSION) {
    throw new Error('Unsupported encryption version')
  }

  const iv = payload.slice(1, 1 + IV_LENGTH)
  const ciphertext = payload.slice(1 + IV_LENGTH)
  const plaintext = await crypto.subtle.decrypt(
    { name: ALGORITHM, iv },
    key,
    ciphertext
  )
  return new TextDecoder().decode(plaintext)
}
