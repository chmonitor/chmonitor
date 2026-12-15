# Plan 151: Test the Polar webhook signature verifier's accept path

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/billing/polar-webhooks.ts apps/dashboard/src/routes/api/v1/webhooks/polar.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: tests
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

`validateEvent` is the only signature gate for every Polar billing webhook.
No test imports it: the route suite starts below the gate, and the anonymous
auth matrix proves only that *unsigned* requests are rejected. If the base64
secret encoding or the header normalization regresses, every real delivery is
403'd and subscription/entitlement updates stop silently while all tests stay
green.

## Current state

- `apps/dashboard/src/lib/billing/polar-webhooks.ts:38-64`:
  ```ts
  export function validateEvent(
    body: string,
    headers: Record<string, string>,
    secret: string
  ): PolarWebhookEvent {
    const base64Secret =
      typeof Buffer !== 'undefined'
        ? Buffer.from(secret, 'utf-8').toString('base64')
        : btoa(secret)
    const normalized: Record<string, string> = {}
    for (const [k, v] of Object.entries(headers)) normalized[k.toLowerCase()] = v
    const webhook = new Webhook(base64Secret)
    try {
      const parsed = webhook.verify(body, normalized) as PolarWebhookEvent
      return parsed
    } catch (err) {
      if (err instanceof SwWebhookError) throw new WebhookVerificationError(err.message)
      throw err
    }
  }
  ```
  (`Webhook` is from `standardwebhooks`; the file also exports
  `WebhookVerificationError`.)
- `apps/dashboard/src/routes/api/v1/webhooks/polar.ts:242-266`: `handlePost`
  returns 501 without a secret, 403 on `WebhookVerificationError`, 400 on other
  parse errors.
- `apps/dashboard/src/routes/api/v1/webhooks/polar.test.ts:116-118` imports only
  `__applySubscriptionForTests`. No test file references `validateEvent`
  (`rg -n 'validateEvent' apps/dashboard/src --glob '*.test.ts'` → only an
  allowlist mention in `auth-guard-coverage.test.ts:55`).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| New suite | `cd apps/dashboard && bun test src/lib/billing/polar-webhooks.test.ts --isolate` | all pass |
| Existing route suite | `cd apps/dashboard && bun test src/routes/api/v1/webhooks/polar.test.ts --isolate` | all pass |
| Lint | `pnpm exec biome check apps/dashboard/src/lib/billing/polar-webhooks.test.ts` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/lib/billing/polar-webhooks.test.ts` (create)

**Out of scope**:
- The implementation (`polar-webhooks.ts`) and the route (`polar.ts`).
- `apps/cloud-hooks` (it has its own billing-deps tests).

## Git workflow

- Branch: `test/polar-webhook-signature`
- Conventional commit, e.g. `test(billing): cover the Polar webhook signature accept path`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Write the verifier tests

Create `apps/dashboard/src/lib/billing/polar-webhooks.test.ts` with bun:test.
Sign payloads with the same library the implementation uses so the test
exercises real verification (not a re-implementation):

```ts
import { describe, expect, test } from 'bun:test'
import { Webhook } from 'standardwebhooks'
import { validateEvent, WebhookVerificationError } from './polar-webhooks'

const SECRET = 'test-polar-secret'
const base64Secret = Buffer.from(SECRET, 'utf-8').toString('base64')
const body = JSON.stringify({ type: 'subscription.created', data: { id: 'sub_1' } })

function signedHeaders(payload: string, id = 'msg_1') {
  const wh = new Webhook(base64Secret)
  return wh.sign(id, new Date(), payload) // returns { 'webhook-id', 'webhook-timestamp', 'webhook-signature' }
}
```

Cases (each its own `test`):
1. **accept path**: `validateEvent(body, signedHeaders(body), SECRET)` returns
   the parsed event (`expect(event.type).toBe('subscription.created')`).
2. **wrong secret**: signed with `SECRET`, verified with `'other-secret'` →
   `expect(() => ...).toThrow(WebhookVerificationError)`.
3. **tampered body**: sign `body`, verify `body + ' '` → throws
   `WebhookVerificationError`.
4. **header case**: uppercase the header keys (`Webhook-Id` etc.) → still
   accepted.
5. **missing headers**: `validateEvent(body, {}, SECRET)` → throws.
6. **valid signature, non-JSON body**: sign `'not json'`, verify → throws.

If `standardwebhooks` is not a direct dashboard dependency, add it as a
devDependency with the same version range the dashboard resolves today
(`rg -n 'standardwebhooks' apps/dashboard/package.json pnpm-lock.yaml`; if it is
only transitive, prefer importing `Webhook` from `@polar-sh/sdk/webhooks` if
that is what `polar-webhooks.ts` imports, or construct the signature header
manually per the Standard Webhooks spec: `v1,<base64 hmac-sha256 of
"{id}.{timestamp}.{payload}">`). Do not add a new runtime dependency.

**Verify**: `cd apps/dashboard && bun test src/lib/billing/polar-webhooks.test.ts --isolate` → 6 tests pass.

### Step 2: Prove the tests can fail

Temporarily change `polar-webhooks.ts` to use `secret` instead of
`base64Secret` (no base64), run the suite, confirm case 1 fails, then revert.

**Verify**: red run fails case 1; green run after revert.

### Step 3: Lint

**Verify**: `pnpm exec biome check apps/dashboard/src/lib/billing/polar-webhooks.test.ts` → exit 0.

## Test plan

Six new tests in one new file: accept path, wrong secret, tampered body, header
case, missing headers, non-JSON body. Structural pattern:
`apps/dashboard/src/lib/billing/guest-ai.test.ts`.

## Done criteria

- [ ] New suite has 6 passing tests
- [ ] Step 2 red/green proof observed
- [ ] Existing `polar.test.ts` still passes
- [ ] `pnpm exec biome check` exits 0
- [ ] `git status --short` lists only the new test file

## STOP conditions

- `standardwebhooks` is not resolvable from the dashboard and neither is
  `@polar-sh/sdk/webhooks`; then report the available import and stop rather
  than hand-rolling crypto you cannot verify.
- The accept path fails with a correctly signed payload: that is a real production
  bug; report it (do not change the test to match).

## Maintenance notes

- When Polar rotates to a new signing scheme, these tests are the canary.
- Reviewer: ensure the test signs with the same algorithm the implementation
  verifies (no circular "mock the verifier" shortcut).
