# Plan 165: Design a lifecycle for `chm_` API keys (spike + prototype)

> **Executor instructions**: Follow this plan step by step. This is a SPIKE:
> the deliverable is a design note plus a minimal prototype, not a finished
> feature. Run every verification command and confirm the expected result. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- packages/mcp-server/src/auth/api-key.ts apps/dashboard/src/routes/api/v1/auth/api-key.ts docs/content/operate/authentication/api-keys.mdx`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M (spike; the full feature is L)
- **Risk**: MED (auth-adjacent; the spike must not change runtime behavior)
- **Depends on**: none
- **Category**: direction
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

`chm_` API keys are stateless HMAC tokens with an expiry. There is exactly one route (POST to issue); nothing can list, revoke or rotate an individual key. A leaked key stays valid until it expires, and the only kill switch is rotating `CHM_API_KEY_SECRET`, which invalidates every key at once. Teams issuing keys to CI, MCP clients and the CLI have no inventory. This spike answers the design questions so a later build plan is safe.

## Current state

- `apps/dashboard/src/routes/api/v1/auth/api-key.ts` — POST-only
  (`handlers: { POST: ... }` at `:152-153`).
- `packages/mcp-server/src/auth/api-key.ts`:
  - `Payload = { sub, iat, exp, scopes? }` (`:8-12`),
  - `issueApiKey` signs `chm_<b64url(payload)>.<b64url(hmac)>` (`:71-85`),
  - verification checks signature + `exp` only.
- `docs/content/operate/authentication/api-keys.mdx:10-12` documents HMAC +
  time-limited keys and no revocation.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Auth package tests | `bun test packages/mcp-server --isolate` | pass |
| Route tests | `cd apps/dashboard && bun test src/routes/api/v1/auth --isolate` | pass |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |

## Scope

**In scope**:
- `docs/knowledge/api-key-lifecycle.md` (create: the design note)
- A prototype behind an **unwired** helper: extend the payload type with an
  optional `jti` and add `isApiKeyRevoked(jti, env)` as an exported function
  with tests, WITHOUT calling it from any request path yet.
- `packages/mcp-server/src/auth/api-key.ts`, its test file,
  `apps/dashboard/src/lib/auth/api-key-revocation.ts` (create, prototype only)

**Out of scope**:
- New HTTP routes, UI, D1 migration, or wiring revocation into verification
  (that is the follow-up build plan).
- Changing the token format in a way that invalidates existing keys.

## Git workflow

- Branch: `spike/api-key-lifecycle`
- Conventional commit, e.g. `spike(auth): design api key revocation`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Write the design note

`docs/knowledge/api-key-lifecycle.md` must answer, with a recommendation each:

1. **Token identity**: add `jti` (random 128-bit, base64url) to the payload.
   Old tokens without `jti`: keep valid until `exp` (no forced rotation) or
   reject? Recommend keep-valid-until-exp and document the window.
2. **Registry**: D1 table in the metadata DB
   (`api_keys(jti PRIMARY KEY, owner_id, label, created_at, revoked_at, last_used_at)`),
   with the existing "no D1 → feature absent" fail-open convention. What is the
   security posture when D1 is unavailable: fail-open (key works) or fail-closed
   (key rejected)? Recommend fail-open for OSS (no DB means no registry) and
   state the cloud trade-off.
3. **Check point**: where verification runs in the request path, and a cache
   (e.g. 10s, mirroring the billing denied-plan cache) so revocation is not a
   per-request D1 roundtrip.
4. **API**: `GET /api/v1/auth/api-keys` (list), `DELETE /api/v1/auth/api-keys/:jti`
   (revoke), keep POST issue. Who may revoke (owner only)?
5. **Rotation**: per-key rotate = revoke + issue; document bulk rotation of
   `CHM_API_KEY_SECRET`.
6. **Docs**: the api-keys page update.

### Step 2: Prototype the payload field

Add `jti?: string` to `Payload`, generate it in `issueApiKey` (existing keys
without it stay valid), and add tests: a token with `jti` round-trips; a legacy
token without `jti` still verifies.

**Verify**: `bun test packages/mcp-server --isolate` → pass.

### Step 3: Prototype the revocation lookup (unwired)

Create `apps/dashboard/src/lib/auth/api-key-revocation.ts`:

```ts
export async function isApiKeyRevoked(jti: string, now = Date.now()): Promise<boolean>
```

Backed by an injected store (a small interface with an in-memory test double and a D1-backed implementation stub). Fail-open when no DB is configured. Unit-test revoked/not-revoked/expired-cache/no-DB.

**Verify**: `cd apps/dashboard && bun test src/lib/auth/api-key-revocation.test.ts --isolate` → pass; `rg -n 'isApiKeyRevoked' apps/dashboard/src --glob '!*.test.*'` → only its own module (unwired).

### Step 4: Report the open questions

List in the note what a build plan still needs (migration, route guards, UI, cache invalidation).

**Verify**: `pnpm exec biome check` on changed files → exit 0; `cd apps/dashboard && pnpm run build` → exit 0.

## Test plan

- `packages/mcp-server`: `jti` round-trip, legacy token compatibility.
- `api-key-revocation.test.ts`: revoked, not revoked, no-DB fail-open, cache expiry.

## Done criteria

- [ ] Design note answers all six questions with recommendations
- [ ] `jti` is issued and legacy tokens still verify
- [ ] `isApiKeyRevoked` exists, is tested, and is NOT called from any route
- [ ] Auth package tests and dashboard build pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- Adding `jti` changes the token length/format in a way existing tests treat as fixed (report).
- The verifier cannot be extended without touching every caller (report the call graph).

## Maintenance notes

- The build plan follows only after the maintainer picks the D1-absent posture.
- Reviewer: confirm the prototype is unwired and no route behavior changed.
