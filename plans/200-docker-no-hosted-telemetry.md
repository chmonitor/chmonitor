# Plan 200: Stop the Docker image from baking hosted analytics and Sentry keys

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result. If a "STOP conditions"
> item occurs, stop and report. The reviewer maintains `plans/README.md`; do not
> edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- Dockerfile scripts/build-node-ci.ts vite.config.ts apps/dashboard/src/lib/analytics/config.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW-MED (must not break the hosted Cloudflare build)
- **Depends on**: none
- **Category**: security
- **Planned at**: commit `3e7e48dda`, 2026-12-09
- **Issue**: #4458

## Why this matters

The published Docker image enables PostHog autocapture and Sentry in the browser, reporting to the hosted service's projects. A self-hosted operator cannot turn it off because the values are inlined at build time. The code intends the opposite: `src/lib/analytics/config.ts` says "a self-hosted instance must never phone home to a third-party analytics platform without an explicit opt-in key", and `vite.config.ts` says Docker/self-host builds fold in no cloud file.

## Current state (from the issue, verified in the repo)

- `Dockerfile` builder stage sets `NODE_ENV=production` and runs `pnpm run build:node:ci`.
- `bun scripts/build-node-ci.ts` spawns `bun run build:node` with the ambient environment.
- Bun auto-loads `.env.$NODE_ENV`, so `apps/dashboard/.env.production` (copied by
  `COPY apps/dashboard/`) populates `process.env` with `CHM_ANALYTICS_KEY` and
  `CHM_SENTRY_DSN`.
- `vite.config.ts` merges `process.env` into its env map and derives
  `VITE_ANALYTICS_KEY` / `VITE_SENTRY_DSN`.
- The `isHostedBuildPipeline` lock covers deployment mode but not these two keys.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Env-filter tests | `bun test scripts --isolate` (or the new test file) | pass |
| Analytics config tests | `cd apps/dashboard && bun test src/lib/analytics --isolate` | pass |
| Node build | `cd apps/dashboard && pnpm run build:node:ci` | exit 0 |

## Scope

**In scope**:
- `scripts/build-node-ci.ts` (and a new `scripts/build-node-env.test.ts`)
- `apps/dashboard/src/lib/analytics/config.ts` only if the opt-in gate needs tightening
- `Dockerfile` only if the env must be cleared there too

**Out of scope**:
- `.env.production` values (they are the hosted product's config)
- The Cloudflare deploy path (`build:production`/`build:preview`)

## Git workflow

- Branch: `fix/docker-no-hosted-telemetry`
- Conventional commit: `fix(build): keep hosted analytics keys out of the docker image`
- No push, no PR.

## Steps

### Step 1: Filter the build env

In `scripts/build-node-ci.ts`, pass a filtered env to the child:

```ts
const DROP = ['CHM_ANALYTICS_KEY', 'CHM_SENTRY_DSN', 'VITE_ANALYTICS_KEY', 'VITE_SENTRY_DSN']
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !DROP.includes(k)))
```

unless an explicit opt-in is present (`CHM_HOSTED_TELEMETRY_BUILD=true`), which the
hosted deploy path never sets for Docker. Keep everything else (BUILD_TARGET, etc.).

**Verify**: a unit test on the filter: with the keys set, the child env lacks all four; with the opt-in, it keeps them.

### Step 2: Assert the analytics gate

Read `apps/dashboard/src/lib/analytics/config.ts`: with no `VITE_ANALYTICS_KEY`, analytics must be disabled. Add a test if one is missing.

**Verify**: `cd apps/dashboard && bun test src/lib/analytics --isolate` → pass.

### Step 3: Build proof

**Verify**: `cd apps/dashboard && pnpm run build:node:ci` → exit 0. Then check the built assets contain no analytics key:
`rg -l 'phc_|us.i.posthog.com|bugsink' apps/dashboard/.output public 2>/dev/null | head` → no match (run with the env unset; the real image check is the reporter's docker grep, which CI can add later).

## Test plan

- New: the env-filter test (drop vs opt-in).
- Analytics: disabled without a key.

## Done criteria

- [ ] Docker/node builds never inherit the hosted analytics/Sentry keys
- [ ] Hosted Cloudflare builds unchanged
- [ ] Tests and node build pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- The Cloudflare production build also goes through `build-node-ci.ts` (then the filter must key off the target, not the script).
- An analytics test asserts the key is always present (report it).

## Maintenance notes

- Any new `VITE_*` telemetry key must be added to `DROP` and the test.
