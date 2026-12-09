---
id: api-key-lifecycle
title: API key lifecycle (chm_ keys)
type: spec
status: active
updated: 2026-12-10
tags:
  - auth
  - api-keys
  - security
  - d1
  - spike
related:
  - cloud-saas-mode
  - metadata-db-optional-config
  - deployment
---

# API key lifecycle (`chm_` keys)

Spike for plan 165, based on commit `3e7e48dda` (2026-12-09). It answers the
design questions so a later build plan is safe. The prototype in this change is
**unwired**: nothing consults it on the request path, so runtime behaviour is
unchanged.

## Current state

`chm_` keys are stateless HMAC-SHA-256 tokens:

```
chm_<b64url(JSON payload)>.<b64url(HMAC-sha256(payload, CHM_API_KEY_SECRET))>
payload = { sub, iat, exp, scopes?, jti? }
```

- Issued by `POST /api/v1/auth/api-key` (`apps/dashboard/src/routes/api/v1/auth/api-key.ts`, POST only).
- Signed and verified in `packages/mcp-server/src/auth/api-key.ts`
  (`issueApiKey` / `verifyApiKey`); verification checks prefix, structure,
  signature and `exp` only.
- Verified in exactly two non-test places:
  - **Dashboard guard** `apps/dashboard/src/lib/auth/api-guard.ts`
    (`verifiedChmApiKeySub` → `hasValidChmApiKey` → `getApiKeyAuthFailure`,
    `enforceAuth`, `isAuthenticatedRequest`), driven by `resolveApiGuard` in
    `apps/dashboard/src/start.ts`.
  - **MCP server** `packages/mcp-server/src/http.ts` (`checkApiKeys`), for `/api/mcp`.

There is no inventory and no per-key revocation. A leaked key stays valid until
`exp`, and the only kill switch is rotating `CHM_API_KEY_SECRET`, which
invalidates every key at once.

## Decisions

### 1. Token identity: add `jti`

**Recommendation: add `jti` = 128-bit random, base64url (22 chars), generated
per issuance; keep old tokens without `jti` valid until `exp`.**

- `jti` identifies one issued key, not one subject: every issuance (including a
  rotation) gets a new one.
- **Legacy tokens (no `jti`): keep valid until `exp`.** Rejecting them would be
  a forced global rotation at deploy time with no overlap window, breaking
  every MCP/CLI/CI client at once. Their remaining lifetime is the exposure
  window: default 30 days, up to 365. They cannot be revoked individually;
  only secret rotation kills them. Document this in the API keys page.
- The prototype stamps `jti` on every new token and surfaces it on
  `ApiKeyVerificationResult` so a future check has access to it. Token length
  grows by ~40 base64 chars; nothing treats length as fixed.

### 2. Registry: D1 table in the metadata DB

**Recommendation: D1 table in the metadata DB, fail-open when no DB is
configured.**

Baseline schema (build plan owns the migration):

```sql
CREATE TABLE api_keys (
  jti          TEXT PRIMARY KEY,
  owner_id     TEXT NOT NULL,
  label        TEXT,
  created_at   INTEGER NOT NULL,
  expires_at   INTEGER,   -- optional: mirror of payload exp, for cleanup
  scopes       TEXT,      -- optional: JSON array, NULL = all scopes
  revoked_at   INTEGER,
  last_used_at INTEGER
);
CREATE INDEX idx_api_keys_owner ON api_keys(owner_id);
```

- The row is written at issue time (`owner_id` = the verified `sub`).
- **No D1 configured → fail-open (key works).** This matches the OSS
  convention "no DB means the feature is absent" (`lib/state-backend/config.ts`,
  `metadata-db-optional-config`): self-hosters who never configured a registry
  must not lose API-key auth because of it.
- **Cloud trade-off.** In cloud D1 is always bound, so "no DB" does not occur;
  the real question is a D1 *error*. Fail-open keeps MCP/CLI/CI working during
  a D1 outage but a revoked (leaked) key stays usable until D1 recovers.
  Fail-closed guarantees revocation but turns any D1 hiccup into a full
  programmatic-auth outage. Recommendation: fail-open with an error metric
  and alert, and revisit if the registry becomes a security boundary. A
  middle ground (fail-closed only for keys previously seen in the registry)
  is possible but needs a positive cache.

### 3. Check point and cache

**Recommendation: check after signature/expiry verification at the two
consumers that already hold the verified result, with a 10 s per-isolate
cache.**

- Keep `verifyApiKey` pure (crypto + expiry). Revocation is deployment state,
  so it belongs where the registry lives: `verifiedChmApiKeySub` in the
  dashboard guard and `checkApiKeys` in the MCP server authenticator. Both
  already receive the verification result, which now carries `jti`.
- Cache: `Map<jti, { revoked, expires }>` with a 10 s TTL and a 500-entry
  bound (sweep expired, then evict oldest), mirroring
  `SUBJECT_DENY_CACHE_TTL_MS` in `lib/billing/plan-capability.ts`.
- Consequence: revocation takes effect within 10 s per isolate. A revoked
  decision may safely be cached longer; a not-revoked one must not.
- Do not cache lookup errors (recovery is immediate).
- `last_used_at` must not be written synchronously per request: that defeats
  the cache. Best-effort async write at most once per cache window, or drop it
  from v1.

### 4. API

**Recommendation: keep POST, add a list and a revoke route.**

- `POST /api/v1/auth/api-key` (unchanged shape) also inserts the registry row.
  The token is returned once and never again.
- `GET /api/v1/auth/api-keys` → the caller's keys: `jti`, `label`,
  `created_at`, `expires_at`, `revoked_at`, `last_used_at`. Never the token or
  signature.
- `DELETE /api/v1/auth/api-keys/:jti` → soft-revoke (`revoked_at = now`, keep
  the row for audit). `204` on success (idempotent when already revoked),
  `404` when unknown **or** not owned (do not leak other users' jti).
- **Who may revoke: the owner only** (`owner_id` = verified `sub`). The admin
  secret (`Bearer CHM_API_KEY_SECRET`) may revoke any key. Note that keys
  minted with the admin secret carry `sub = label` (`cli` by default), not a
  user id, so only the admin secret can revoke those.
- Both new routes must require authentication; do not add them to the
  api-guard public exemption list.

### 5. Rotation

**Recommendation: per key, rotate = issue new + revoke old; for the secret,
plan an overlap window.**

- Per-key rotation is just "issue a new key (new `jti`), then revoke the old
  one". A `POST /api/v1/auth/api-keys/:jti/rotate` returning the new token is a
  build-plan nicety; manual revoke + issue is enough for v1. Keep an overlap
  until the client is re-keyed.
- Bulk rotation of `CHM_API_KEY_SECRET` invalidates **every** key instantly:
  the signature check fails before any registry lookup, so revocation cannot
  keep old keys alive. Procedure: list the inventory → issue replacements →
  deploy with both secrets accepted (`CHM_API_KEY_SECRET` plus a verify-only
  `CHM_API_KEY_SECRET_PREVIOUS`) → revoke old rows → drop the old secret.
  Without the overlap this is a hard cutover; document it if the overlap is
  not adopted.
- Tokens without `jti` can only be rotated this way.

### 6. Docs

**Recommendation: extend `docs/content/operate/authentication/api-keys.mdx`
(build plan, not this spike) with a "Manage, revoke and rotate" section:**
list/revoke endpoints, token shown only once, the 10 s revocation delay,
legacy keys without `jti` (revocable only via secret rotation), the fail-open
posture and its meaning, and the secret-rotation procedure. Keep the current
HMAC/time-limited description; add the two sentences it is missing about
revocation.

## Prototype in this spike

- `packages/mcp-server/src/auth/api-key.ts` + its test: `jti?: string` in the
  payload, generated on issue, surfaced on the verification result; legacy
  tokens still verify.
- `apps/dashboard/src/lib/auth/api-key-revocation.ts` + its test:
  `isApiKeyRevoked(jti, now = Date.now())` over an injectable
  `ApiKeyRevocationStore`, an in-memory double in tests, a D1-backed
  implementation stub, a 10 s bounded cache, and fail-open on no store,
  empty `jti` and store errors.
- Unwired by construction: `rg -n 'isApiKeyRevoked' apps/dashboard/src
  --glob '!*.test.*'` matches only the module itself. No route, guard or
  verifier calls it, and there is no `api_keys` migration.

## Open questions for the build plan

1. **D1-absent posture** (maintainer call): fail-open on lookup errors in
   cloud too, or fail-closed? The registry is only a real security boundary
   if it fails closed.
2. **Wiring point**: dashboard guard + MCP authenticator (recommended), or an
   optional `isRevoked` callback inside `verifyApiKey` so every caller gets it
   for free?
3. **Migration mechanics**: the `api_keys` table in the metadata DB
   migrations, retention/cleanup of expired rows, and whether `expires_at` /
   `scopes` are stored.
4. **`last_used_at`**: throttled async update, or drop it?
5. **Route guards**: owner scoping, admin-secret override, rate limits, audit
   log entries, and the 404-vs-403 choice.
6. **UI**: list/revoke page, one-time token display, revoke confirmation.
7. **Cache invalidation**: per-isolate TTL only (max 10 s staleness); is that
   acceptable for a revoke response, or should the response warn?
8. **Secret overlap**: adopt `CHM_API_KEY_SECRET_PREVIOUS` or document a hard
   cutover?
9. **Issue-time registry failure**: fail the issuance (key would be
   unrevokable) or fail open? Cloud can fail the request; OSS has no registry.
10. **`jti` collisions**: 128-bit random makes them negligible; the PRIMARY
    KEY insert is the backstop.
