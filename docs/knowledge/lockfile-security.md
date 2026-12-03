---
id: lockfile-security
title: Lockfile Security Refresh
type: workflow
status: active
updated: 2026-12-03
tags:
  - security
  - dependencies
  - pnpm
  - dependabot
related:
  - deployment
  - pstack-validation
---

# Lockfile Security Refresh

## Rule

A red `Dependabot Updates` workflow on `main` is a real signal, not noise. Each
failed job is a security advisory that Dependabot could not patch
(`security_update_not_possible`, "latest resolvable version" older than the
fixed one). It happens because the standalone workspaces (`apps/landing`,
`blog`, `docs`, `dashboard`, `telemetry`, `bug-handler`, `cloud-hooks`,
`.deepsec`, plus the root) each have their own `pnpm-lock.yaml`, and a
transitive package locked months ago is never bumped on its own.

Run `scripts/audit-lockfiles.sh` to see what is actually vulnerable per
lockfile. On 2026-10-22 it reported 1 to 28 advisories per lockfile (one
critical in `apps/blog`, 9 to 15 high in each static site); #4087, #4088,
#4089, #4090 and the `cloud-hooks` follow-up brought every lockfile to 0 except
the cases below.

## Procedure

1. Audit: `scripts/audit-lockfiles.sh [dir]`.
2. Update only the flagged packages, not everything:
   `pnpm update <pkg...> --depth 10 --lockfile-only` in a **scratch copy**
   (lockfile, manifests, `pnpm-workspace.yaml`, and the `packages/*`
   manifests for apps that use `workspace:*`).
3. Re-audit. What remains is usually `sharp` under `wrangler > miniflare` (or
   `@cloudflare/vite-plugin > miniflare`), which pins an affected 0.34 line.
   Add `overrides: sharp: ^0.35.5` to that app's `pnpm-workspace.yaml`.
4. Copy the lockfile (and any changed manifest line) into a worktree, then check
   `pnpm install --frozen-lockfile --lockfile-only` in each directory under its
   pinned pnpm.
5. One PR per group of apps; watch the per-app workflows (`landing`, `blog`,
   `docs`, `cloud-hooks`, `bug-handler`), which are not required checks.

## Traps

- **Do the update with the newer global pnpm, outside the repo tree.** The
  committed lockfiles were written by a newer pnpm than the pinned 10.18.0
  (root `packageManager`). pnpm 10.18 drops the `libc` fields that choose glibc
  versus musl native binaries. Inside the repo the corepack shim always selects
  the pinned version, so run the update in a scratch directory with no
  `packageManager` field. Check that no retained package lost `libc`.
- **`apps/cloud-hooks` and `apps/dashboard` link `packages/*`.** The scratch copy
  needs the `packages/*` manifests. `cloud-hooks` has no `packages:` entry in its
  committed workspace file; temporarily add `packages: ['../../packages/*']` in
  the scratch copy only (it reproduces the committed importers) and keep the
  real file unchanged apart from the override.
- **A pnpm override does not move an auto-installed peer.** In `.deepsec` the
  `@modelcontextprotocol/sdk` copy came in as a peer of
  `@anthropic-ai/claude-agent-sdk`. The fix was a direct dependency in
  `.deepsec/package.json`; an override that disagrees with that direct range
  makes pnpm 11 report `ERR_PNPM_OUTDATED_LOCKFILE`.
- **`pnpm update <direct dep>` bumps the manifest range** (for example
  `vite ^8.0.16` to `^8.3.4`). That is intended, since it raises the floor.

## Known remaining

Checked 2026-12-03 after refreshing `tar`/`hono`/`cross-spawn` in `.deepsec` and
`basic-ftp`/`cross-spawn`/`ws`/`glob` in `apps/dashboard`. These cannot be
fixed from this repo; every one is a parent range that does not reach the fix:

- `extract-zip <= 2.0.1` (high, no patched version) through
  `@cloudflare/puppeteer > @puppeteer/browsers` in `apps/dashboard`.
- `katex` below 0.18.2 (low) through `mermaid` in `apps/dashboard` and
  `apps/docs`; the fix crosses `mermaid`'s range.
- `glob` 13 (needs 14.0.6) through `@sentry/bundler-plugin-core` in
  `apps/dashboard`; the parent pins the previous major. `minimatch` is forced to
  11 with an override in `apps/dashboard` and `.deepsec` (2026-12-03): `glob` 13
  only uses `minimatch`'s stable API, and a scratch run of `glob@13.0.7` gave
  identical results on 10.2.6 and 11.0.10.
- `zod` 3.24.4 (high, needs 4.6.6) through `@anthropic-ai/claude-agent-sdk`,
  `@modelcontextprotocol/sdk` and `@vercel/sandbox` in `.deepsec`; a major bump.
- `zod` in the vendored
  `.agents/skills/remotion-to-hyperframes/assets/test-corpus/**/package.json`
  (no lockfile; a test fixture, not shipped).

`.deepsec` pins `tar: ^8.0.2` (override) because every `tar` 7.x advisory is
fixed only in 8.x; tar 8 needs Node 22 or newer.

**Why the workflow stays red.** `Dependabot Updates` retries each of the items
above on every push, so a red run alone no longer means a new advisory. Compare
`scripts/audit-lockfiles.sh` output (or the open alerts) against this list: a
package not named here is new and fixable. The `exclude-paths` option of
`dependabot.yml` only applies to version-update entries, and this repo has none
for npm, so the vendored fixture cannot be excluded from security updates there;
dismiss its alert with a reason in the GitHub UI instead.

## Release PRs

Release-please PRs (`chore(main): release ...`) are never merged by agents,
including after a security refresh.
