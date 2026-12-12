# Plan 159: Encrypt alerting channel and webhook-signing secrets at rest

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/health/alert-channel-config-store.ts apps/dashboard/src/lib/health/server-channel-resolve.ts apps/dashboard/src/lib/events/subscription-store.ts apps/dashboard/src/lib/events/outbound-bus.ts apps/dashboard/src/lib/health/alert-routing.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: MEDIUM
- **Depends on**: none
- **Category**: security
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Alert-channel API keys/bot tokens and outbound-webhook HMAC signing secrets are stored in plaintext in the metadata DB. Anyone who can read that DB (backup, replica, export, shared Postgres, a DBA, or a SQL injection elsewhere) can send messages as the operator's bots and forge signed deliveries to every customer webhook endpoint. The response masking in `health/alert-config.ts` protects the API response, not the data at rest. The repo already has the right convention for two other secret classes (`connection-store/crypto.ts`, `ai/agent/mcp/registry-crypto.ts`), so this is aligning a third.

## Current state

- `apps/dashboard/src/db/conversations-migrations/0026_alert_channel_config.sql:28`:
  `secret TEXT` (comment: "write-only and masked on read").
- `apps/dashboard/src/db/conversations-migrations/0012_webhook_subscriptions.sql:10`:
  `secret TEXT NOT NULL` (HMAC signing secret), read/written raw in
  `apps/dashboard/src/lib/events/subscription-store.ts:180,281-296,332`.
- `apps/dashboard/src/lib/health/alert-routing.ts:342-374` inserts
  `routing_key`, `telegram_bot_token`, `ntfy_token`, `pushover_token`,
  `matrix_access_token` in plaintext.
- The real `alert_channel_config.secret` store is
  `apps/dashboard/src/lib/health/alert-channel-config-store.ts`:
  `D1_UPSERT_CHANNEL_CONFIG_SQL:136-148` writes `secret` (write-only
  keep-on-empty `CASE`), `upsertChannelConfig():228-268` binds it, and
  `rowToConfig():119` / `D1_LIST_CHANNEL_CONFIG_SQL:125` return it raw.
  `apps/dashboard/src/lib/health/alert-config-channels.ts` is a types-only leaf
  (43 lines, no `secret`).
- Dispatch/read sites: `apps/dashboard/src/lib/health/server-channel-resolve.ts:104-152`
  turns `row.secret` into per-channel dispatch configs; the webhook HMAC is
  computed in `apps/dashboard/src/lib/events/outbound-bus.ts:195`
  (`signPayload(sub.secret, body)`).
- Existing convention: `apps/dashboard/src/lib/connection-store/crypto.ts`
  (versioned AES-256-GCM envelope, key from
  `CHM_USER_CONNECTIONS_ENCRYPTION_KEY` or SHA-256 of `CLERK_SECRET_KEY`,
  returns `null` when no key is available).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Targeted tests | `cd apps/dashboard && bun test src/lib/secrets src/lib/events src/lib/health/alert-routing.test.ts --isolate` | all pass |
| Typecheck | `cd apps/dashboard && pnpm run type-check` | exit 0 (after `pnpm run build` once if routeTree is missing) |
| Lint | `pnpm exec biome check <changed files>` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/lib/secrets/at-rest.ts` (create)
- `apps/dashboard/src/lib/secrets/at-rest.test.ts` (create)
- `apps/dashboard/src/lib/health/alert-channel-config-store.ts`
- `apps/dashboard/src/lib/health/server-channel-resolve.ts`
- `apps/dashboard/src/lib/events/subscription-store.ts`
- `apps/dashboard/src/lib/events/outbound-bus.ts`
- `apps/dashboard/src/lib/health/alert-routing.ts`
- The secret-at-rest assertions in the tests named under Test plan (they must
  assert ciphertext at rest and plaintext at use).

**Out of scope**:
- `connection-store/crypto.ts` and `registry-crypto.ts` (do not refactor them).
- Migration SQL files (no schema change: the columns stay TEXT).
- API response masking (already correct).
- Any runtime dependency change.

## Git workflow

- Branch: `fix/encrypt-alerting-secrets`
- Conventional commit, e.g. `fix(security): encrypt alerting and webhook secrets at rest`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Add the envelope module

Create `apps/dashboard/src/lib/secrets/at-rest.ts` with the same shape as
`connection-store/crypto.ts` but a distinct salt:
`chm:alerting-secrets:v1:${secret}`. Export:
- `deriveSecretsKey(): Promise<CryptoKey | null>` (priority:
  `CHM_USER_CONNECTIONS_ENCRYPTION_KEY` → `CLERK_SECRET_KEY`, same validation).
- `isSecretsEncryptionConfigured(): boolean`.
- `sealSecret(plain: string): Promise<string>` → returns
  `v1:<base64(iv|ciphertext)>` when a key exists, else `plain:<value>`.
- `openSecret(stored: string): Promise<string>` → accepts `v1:` (decrypt),
  `plain:` (strip prefix), and a legacy un-prefixed value (return as-is).
- Version byte inside the payload, IV 12 bytes, AES-GCM, like the existing
  module.

**Verify**: `pnpm exec biome check apps/dashboard/src/lib/secrets/at-rest.ts` → exit 0; write `at-rest.test.ts` covering round-trip, no-key → `plain:`, wrong key rejects, bad version rejects, legacy passthrough. `bun test src/lib/secrets --isolate` → pass.

### Step 2: Seal on write, open on read

- `alert-channel-config-store.ts`: seal `secret` in `upsertChannelConfig`;
  open it only in `server-channel-resolve.ts` where the per-channel dispatch
  configs are built. Masked UI reads keep returning a masked value (do not
  decrypt for display).
- `subscription-store.ts`: seal the `secret` column on create/update; open it
  in `outbound-bus.ts:195` just before `signPayload`.
- `alert-routing.ts`: seal `routing_key`, `telegram_bot_token`, `ntfy_token`,
  `pushover_token`, `matrix_access_token` on insert/update; open at dispatch.
- Sentinel rows that bind NULL (`log-alert-level-store.ts:89`,
  `notification-limits-store.ts:63`, `alert-digest-settings-store.ts:119`) need
  no change.

**Verify**: `rg -n 'sealSecret|openSecret' <the three files>` → sealed on every
write site, opened only at dispatch; `cd apps/dashboard && bun test src/lib/events src/lib/health --isolate` → all pass.

### Step 3: Prove the stored value is not plaintext

Add to `at-rest.test.ts` (or the store test) an assertion that a stored row for
a known secret does not contain the plaintext, and that reading it back yields
the plaintext. Use the existing in-memory `bun:sqlite` test pattern in
`subscription-store.sql.test.ts`.

**Verify**: the assertion fails if `sealSecret` is temporarily replaced with
identity; passes otherwise.

### Step 4: Regression

**Verify**: `cd apps/dashboard && pnpm run type-check` → exit 0;
`pnpm exec biome check` on changed files → exit 0.

## Test plan

- New: `src/lib/secrets/at-rest.test.ts` (round-trip, no-key, wrong-key, version, legacy).
- Extended: the store/SQL tests for the three writers, asserting ciphertext at rest and plaintext at use.
- Existing `server-sweep.test.ts` and `alert-routing` tests must pass, after
  updating the assertions that currently expect raw secrets at rest (they
  encode the bug): `alert-channel-config-store.sql.test.ts:66,94,125`,
  `subscription-store.sql.test.ts:71`, `alert-channel-config-store.test.ts:183,189`,
  `alert-routing.test.ts:841,846,1006`. Assert ciphertext at rest and the
  plaintext value at use.

## Done criteria

- [ ] No write path stores a raw secret (`rg -n 'secret: (route|input|channel)\.' <stores>` shows only sealed values)
- [ ] Legacy plaintext rows still dispatch (read test)
- [ ] Targeted suites pass; `pnpm run type-check` exits 0
- [ ] No migration file changed
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- A store has a secret-bearing write site outside the in-scope file list
  (report it before widening scope).
- The dispatch path cannot access the key at runtime (report; do not fall back
  to plaintext in cloud mode).

## Maintenance notes

- Cloud always has a key (Clerk); OSS without a key keeps working via the `plain:` marker and can re-encrypt lazily on next write. A future backfill can seal old rows.
- Rotating `CLERK_SECRET_KEY` re-keys these secrets exactly like user connections.
- Reviewer: confirm no secret is decrypted into a response or a log.
