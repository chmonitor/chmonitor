# Plan 155: Cover the fail-closed paths of MCP registry secret encryption

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/ai/agent/mcp/registry-crypto.ts apps/dashboard/src/lib/ai/agent/mcp/__tests__/registration-store.test.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: tests
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

MCP registry auth secrets are encrypted at rest with a key derived from an operator secret. The only coverage is a round-trip inside `registration-store.test.ts` with a key preset in the environment. Nothing tests the contract callers rely on: when no key is available, persistence must throw rather than store plaintext. A wrong key or an unsupported payload version is likewise untested, and those mistakes surface only as undecryptable secrets in production.

## Current state

`apps/dashboard/src/lib/ai/agent/mcp/registry-crypto.ts`:

- `:34-59` `deriveEncryptionKey()`: explicit `CHM_USER_CONNECTIONS_ENCRYPTION_KEY` (must be 32 bytes after base64 decode, else throws), else SHA-256 of `chm:mcp-registry:v1:${CLERK_SECRET_KEY}`, else `null`.
- `:67-72` `isRegistryEncryptionConfigured()`.
- `:74-75` `KEY_UNAVAILABLE_ERROR`.
- `:77-95` `encryptRegistrySecret` (throws when no key; payload = `[VERSION, iv(12), ciphertext]`, base64).
- `:97-118` `decryptRegistrySecret` (throws when no key; rejects `payload[0] !== VERSION` with `'Unsupported encryption version'`).

The only test is `apps/dashboard/src/lib/ai/agent/mcp/__tests__/registration-store.test.ts:185-213` (round-trip through the store), with the key preset at `:73`.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| New suite | `cd apps/dashboard && bun test src/lib/ai/agent/mcp/__tests__/registry-crypto.test.ts --isolate` | all pass |
| Store suite | `cd apps/dashboard && bun test src/lib/ai/agent/mcp/__tests__/registration-store.test.ts --isolate` | all pass |
| Lint | `pnpm exec biome check apps/dashboard/src/lib/ai/agent/mcp/__tests__/registry-crypto.test.ts` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/lib/ai/agent/mcp/__tests__/registry-crypto.test.ts` (create)

**Out of scope**:
- `registry-crypto.ts` itself (unless a test exposes a real bug: then STOP).
- `registration-store.test.ts`.

## Git workflow

- Branch: `test/mcp-registry-crypto`
- Conventional commit, e.g. `test(mcp): cover registry secret encryption fail-closed paths`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Write the suite

Create `apps/dashboard/src/lib/ai/agent/mcp/__tests__/registry-crypto.test.ts`
with bun:test. Save and restore both env vars around each test (the pattern in
`apps/dashboard/src/lib/ai/agent/__tests__/clickhouse-agent-openrouter.test.ts:42-81`):

```ts
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { decryptRegistrySecret, encryptRegistrySecret } from '../registry-crypto'

const KEY_A = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)))
const KEY_B = btoa(String.fromCharCode(...new Uint8Array(32).fill(9)))
let savedKey: string | undefined
let savedClerk: string | undefined
beforeEach(() => {
  savedKey = process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY
  savedClerk = process.env.CLERK_SECRET_KEY
})
afterEach(() => {
  if (savedKey === undefined) delete process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY
  else process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY = savedKey
  if (savedClerk === undefined) delete process.env.CLERK_SECRET_KEY
  else process.env.CLERK_SECRET_KEY = savedClerk
})
```

Cases (each its own `test`):
1. **round-trip** with `CHM_USER_CONNECTIONS_ENCRYPTION_KEY=KEY_A`:
   `decrypt(encrypt('s')) === 's'`, and the ciphertext is not the plaintext.
2. **no key**: delete both env vars → `expect(encryptRegistrySecret('s')).rejects.toThrow(/encryption unavailable/)` and same for decrypt.
3. **wrong key**: encrypt under KEY_A, switch to KEY_B, decrypt rejects
   (`rejects.toThrow()`).
4. **unsupported version**: encrypt under KEY_A, base64-decode, set byte 0 to
   `0xff`, re-encode, decrypt rejects with `/Unsupported encryption version/`.
5. **invalid explicit key length**: set the env var to a 31-byte base64 value →
   encrypt rejects with `/32 bytes/`.
6. **key source matters**: encrypt under KEY_A, then delete the explicit key and
   set `CLERK_SECRET_KEY='clerk-secret'`, decrypt rejects (the Clerk-derived key
   differs).

**Verify**: `cd apps/dashboard && bun test src/lib/ai/agent/mcp/__tests__/registry-crypto.test.ts --isolate` → 6 tests pass.

### Step 2: Prove case 2 can fail

Temporarily change `encryptRegistrySecret` to fall back to a fixed key when
`deriveEncryptionKey()` returns null, run the suite, confirm case 2 fails, then
revert.

**Verify**: red run fails case 2; green run after revert.

### Step 3: Lint

**Verify**: `pnpm exec biome check apps/dashboard/src/lib/ai/agent/mcp/__tests__/registry-crypto.test.ts` → exit 0.

## Test plan

Six new tests in one new file, following the env save/restore pattern of `clickhouse-agent-openrouter.test.ts`. No production code changes.

## Done criteria

- [ ] New suite has 6 passing tests
- [ ] Step 2 red/green proof observed
- [ ] `registration-store.test.ts` still passes
- [ ] `pnpm exec biome check` exits 0
- [ ] `git status --short` lists only the new test file

## STOP conditions

- A test exposes a real bug (e.g. plaintext persisted with no key): STOP and report it, do not adjust the expectation.
- `btoa`/`atob` are unavailable in the dashboard test runtime: use `Buffer` and note it.

## Maintenance notes

- If a new key source is added to `deriveEncryptionKey`, extend the "key source matters" case.
- Reviewer: confirm each test restores the env and no test depends on execution order.
