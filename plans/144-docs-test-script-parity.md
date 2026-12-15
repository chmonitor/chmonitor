# Plan 144: Make the docs test script complete by construction

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/docs/package.json apps/docs/src`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: tests
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

`apps/docs/package.json`'s `test` script lists every test file by hand. It
happens to cover all 14 files today, but a new `src/lib/*.test.ts` is silently
never run by `pnpm test` (which `.github/workflows/docs.yml` invokes). Tests that
rot without failing CI are worse than no tests. This plan keeps the fast
node:test/bun split but adds a parity test that fails the moment the list drifts.

## Current state

- `apps/docs/package.json:16`:
  ```json
  "test": "node --test src/styles/*.test.mjs src/lib/docs-nav-ctas.test.mjs && bun test src/lib/reading-time.test.ts src/lib/crawler-index.test.ts src/lib/canonical-path.test.ts src/lib/seo.test.ts src/lib/robots-response.test.ts src/lib/markdown-negotiation.test.ts src/components/mdx/mermaid.test.ts src/components/mdx/zoom-controller.test.ts src/components/mdx/presentational.test.tsx src/components/mdx/docs-data-components.test.tsx wrangler.toml.test.ts"
  ```
- 14 test files exist today:
  - `node --test` (`.mjs`): `src/styles/article-actions.test.mjs`,
    `src/styles/mobile-header.test.mjs`, `src/lib/docs-nav-ctas.test.mjs`
  - `bun test`: the 10 `.ts`/`.tsx` files listed above plus
    `wrangler.toml.test.ts`.
- Conventions: bun:test for TS (`apps/docs/src/lib/seo.test.ts`), node:test for
  `.mjs` style tests.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Run docs tests | `cd apps/docs && pnpm test` | exit 0, all suites pass |
| Lint new file | `pnpm exec biome check apps/docs/src/test-script-parity.test.ts` | exit 0 |

## Scope

**In scope**:
- `apps/docs/package.json` (the `test` script only)
- `apps/docs/src/test-script-parity.test.ts` (create)

**Out of scope**:
- The test files themselves; do not convert `.mjs` node:test files to bun.
- Any workflow file.

## Git workflow

- Branch: `test/docs-test-script-parity`
- Conventional commit, e.g. `test(docs): fail when the test script misses a test file`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Add the parity test

Create `apps/docs/src/test-script-parity.test.ts` with bun:test:

```ts
import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const appRoot = fileURLToPath(new URL('..', import.meta.url)) // apps/docs
const script = (JSON.parse(readFileSync(join(appRoot, 'package.json'), 'utf8')) as {
  scripts: Record<string, string>
}).scripts.test

function collect(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...collect(full))
    else if (/\.test\.(ts|tsx|mjs)$/.test(entry)) out.push(relative(appRoot, full))
  }
  return out
}

const files = [...collect(join(appRoot, 'src')), 'wrangler.toml.test.ts']
const tokens = script.split(/\s+/)

function covered(file: string): boolean {
  return tokens.some((token) => {
    if (!token.includes('*')) return token === file
    const pattern = token
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*')
    return new RegExp(`^${pattern}$`).test(file)
  })
}

describe('apps/docs test script', () => {
  test('runs every test file', () => {
    expect(files.filter((file) => !covered(file))).toEqual([])
  })
})
```

**Verify**: `pnpm exec biome check apps/docs/src/test-script-parity.test.ts` → exit 0.

### Step 2: Register the new test in the script

Append ` src/test-script-parity.test.ts` to the `bun test ...` part of the
`test` script in `apps/docs/package.json` (keep the `node --test` part first).

**Verify**: `cd apps/docs && pnpm test` → exit 0 and the parity test appears in the output.

### Step 3: Prove the parity test can fail

Create a temporary file `apps/docs/src/lib/zz-drift.test.ts` containing
`import { test } from 'bun:test'; test('x', () => {})`, run
`cd apps/docs && pnpm test`, confirm the parity test fails naming
`src/lib/zz-drift.test.ts`, then delete the temporary file and re-run
`pnpm test` to confirm green.

**Verify**: red run names the drifted file; green run passes after deletion.

## Test plan

The new test IS the test plan: it encodes "every test file must run" rather than
today's incident. Red/green is proven in Step 3.

## Done criteria

- [ ] `cd apps/docs && pnpm test` exits 0
- [ ] `apps/docs/src/test-script-parity.test.ts` exists and is listed in the script
- [ ] The Step 3 red/green proof was observed and described in the report
- [ ] `pnpm exec biome check apps/docs/src/test-script-parity.test.ts` exits 0
- [ ] `git status --short` lists only the two in-scope files

## STOP conditions

- `bun test` in apps/docs starts executing the `.mjs` node:test files (runner
  collision) and fails for reasons unrelated to this change.
- The script uses a shell construct the token parser cannot represent (e.g.
  env prefixes or `&&` groups beyond the two known runners).

## Maintenance notes

- Adding a test file under `apps/docs/src` now requires adding it to the script
  in the same change; CI enforces it.
- If the docs app later switches to a single runner, delete this parity test
  and use `bun test src`.
