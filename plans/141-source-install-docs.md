# Plan 141: Align source install/run docs with the isolated dashboard workspace

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- docs/content/guide/getting-started.mdx docs/content/guide/getting-started/local.mdx docs/content/operate/deploy/self-host.mdx AGENTS.md TESTING.md`
> On any in-scope change, compare the excerpts below against the live text
> before proceeding; a mismatch is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: plans/140-real-root-scripts.md (root script names/descriptions)
- **Category**: docs
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The source install/self-host instructions cannot work as written. The repo is
a pnpm workspace whose root only contains `apps/mcp` and `packages/*`; the
dashboard is an isolated workspace with its own `pnpm-lock.yaml`
(`apps/dashboard/README.md:127-137`). A root `pnpm install` never installs the
dashboard's dependencies, so the documented `pnpm run dev` / `pnpm run build`
either fail to resolve modules or run the wrong thing. For self-host, the docs
also pair the default (Cloudflare) build with the Node `start` script, so the
`.output` they expect is not the artifact that gets produced.

After this plan, every source path says: install in both places, run the app
from `apps/dashboard`, and build the Node target before `start:node`.

## Current state

- `docs/content/guide/getting-started.mdx:66-70`:
  ```bash
  git clone https://github.com/chmonitor/chmonitor
  cd chmonitor
  pnpm install
  ```
  and `:92-96`:
  ```bash
  pnpm run dev
  ```
  Open http://localhost:3000.
- `docs/content/guide/getting-started/local.mdx:46-48` shows only the root
  `pnpm install`; `:177-184` correctly does `cd apps/dashboard && pnpm run dev`.
- `docs/content/operate/deploy/self-host.mdx:9` promises
  `pnpm install && pnpm run build && pnpm run start`; `:32-36` installs only at
  the root; `:52-55` runs `pnpm run build` + `pnpm run start`; `:72-80` runs
  `pnpm run start` after writing `.env.local`.
- Build-target facts (verified in this repo):
  - `apps/dashboard/package.json`: `"build": "vite build && tsc --noEmit"`,
    `"build:node": "BUILD_TARGET=node vite build"`,
    `"build:node:ci": "bun scripts/build-node-ci.ts"`,
    `"start:node": "node .output/server/index.mjs"`.
  - `apps/dashboard/vite.config.ts:531-537`: default target is Cloudflare;
    `BUILD_TARGET=node` emits the Nitro node-server `.output`.
  - `Dockerfile:64-72`: the Node image uses `pnpm run build:node:ci`, with the
    comment that a bare `vite build` finishes writing `.output` but never exits.
- `AGENTS.md:492-493` describe `pnpm run dev` as "via turbo" and
  `AGENTS.md:500` describes `pnpm run test` as "orchestrated via turbo";
  `AGENTS.md:496` says only "If `node_modules/` is missing, run `pnpm install`
  first"; `AGENTS.md:572` lists `pnpm run type-check` as standalone.
  `TESTING.md` (All Tests section, ~line 217) repeats the turbo claim.
- Convention: `docs/content/**` is the committed source of truth; the Fumadocs
  site at `apps/docs` regenerates its content from it. Edit ONLY
  `docs/content/**`, never `apps/docs/content/docs/**`.
- Docs frontmatter has `title`, `seoTitle`, `description`, `icon`, and an
  optional `updated:` date (`self-host.mdx:6` has `updated: 2026-10-11`).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Markdown link gate | `bun test tests/repo/markdown-links.test.ts` | all pass |
| Biome on touched md/ts | `pnpm exec biome check AGENTS.md TESTING.md` | exit 0 |
| Static spot checks | `rg -n` commands in each step | exact matches listed |

Do not run the docs build (`cd apps/docs && pnpm run build`) unless the operator
asks; it is slow and CI covers it.

## Scope

**In scope** (the only files you may modify):
- `docs/content/guide/getting-started.mdx`
- `docs/content/guide/getting-started/local.mdx`
- `docs/content/operate/deploy/self-host.mdx`
- `AGENTS.md` (only the command-description lines listed above)
- `TESTING.md` (only the "All Tests (Recommended)" description)

**Out of scope** (do NOT touch):
- `apps/docs/content/docs/**` — regenerated, gitignored.
- `apps/dashboard/package.json`, root `package.json`, `.husky/**` — plan 140
  owns the scripts.
- `Dockerfile` / `docker-compose.yml` / deploy manifests — they already use the
  right commands.
- `docs/content/operate/deploy/docker.mdx` and other deploy pages not listed.

## Git workflow

- Branch: `docs/source-install-paths`
- Conventional commits, e.g. `docs: fix source install and node self-host steps`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Fix the getting-started "From source" tab

In `docs/content/guide/getting-started.mdx`:

1. Replace the clone/install block (`:66-70`) with:
   ```bash
   git clone https://github.com/chmonitor/chmonitor
   cd chmonitor
   pnpm install                    # root workspace: packages + tooling
   (cd apps/dashboard && pnpm install)   # the dashboard app installs in isolation
   ```
2. Replace the dev-server block (`:92-96`) with:
   ```bash
   cd apps/dashboard
   pnpm run dev
   ```
   Keep the "Open http://localhost:3000." sentence.
3. If the page's opening sentence still implies a single install, adjust only
   that clause; do not rewrite the page.

**Verify**: `rg -n 'apps/dashboard && pnpm install|cd apps/dashboard' docs/content/guide/getting-started.mdx` → both patterns present.

### Step 2: Fix local development

In `docs/content/guide/getting-started/local.mdx`:

1. After the root install block (`:46-48`), add:
   ```bash
   cd apps/dashboard
   pnpm install
   ```
   (or a one-line comment explaining the dashboard has its own lockfile).
2. Leave the existing `cd apps/dashboard && pnpm run dev` step (`:177-184`)
   as is.

**Verify**: `rg -n 'apps/dashboard' docs/content/guide/getting-started/local.mdx` → the install mention and the dev step both match.

### Step 3: Fix the Node self-host path

In `docs/content/operate/deploy/self-host.mdx`:

1. Update the summary sentence (`:9`) to name the real sequence: install in
   both places, build the Node target, then `start:node`.
2. In "Clone and install" (`:32-37`), keep the root `pnpm install` and add:
   ```bash
   cd apps/dashboard && pnpm install
   ```
3. Replace the "Build and start" block (`:52-55`) with:
   ```bash
   cd apps/dashboard
   pnpm run build:node:ci   # writes .output/server/index.mjs and exits
   pnpm run start:node
   ```
   Add one sentence: the default `pnpm run build` targets the Cloudflare
   Worker; the Node server needs the `BUILD_TARGET=node` artifact.
4. In the `.env` example block (`:72-80`), change the trailing
   `pnpm run start` to `pnpm run start:node` (still inside `apps/dashboard`),
   and bump the frontmatter `updated:` date to today.

**Verify**: `rg -n 'build:node:ci|start:node' docs/content/operate/deploy/self-host.mdx` → each appears at least once; `rg -n '^pnpm run build$|^pnpm run start$' docs/content/operate/deploy/self-host.mdx` → no matches.

### Step 4: Align the AGENTS.md and TESTING.md command descriptions

In `AGENTS.md`, update only these descriptions (keep list structure and line
position):
- `:492` → `- \`pnpm run dev\` - Start the dashboard dev server (Vite; \`pnpm run dev:mcp\` starts the MCP worker)`
- `:500` → `- \`pnpm run test\` - Run the workspace package suites, then the dashboard suite (bun test)`
- `:496` → append: `apps/dashboard has its own lockfile: also run \`(cd apps/dashboard && pnpm install)\` when its \`node_modules\` is missing.`
- `:572` → `- \`pnpm run type-check\` - Type-check the workspace packages, then apps/dashboard`

In `TESTING.md`, in the "All Tests (Recommended)" block, replace
"orchestrated via turbo across all workspaces" with
"runs the root-workspace package suites, then the dashboard suite".

**Verify**: `rg -n 'via turbo' AGENTS.md TESTING.md` → no matches (or only unrelated historical mentions; report any you intentionally keep).

## Test plan

Docs-only change. The regression guards are:
- `bun test tests/repo/markdown-links.test.ts` → all pass (catches broken
  relative links).
- The `rg` assertions in each step (they fail on the old text).
No new test files.

## Done criteria

- [ ] `bun test tests/repo/markdown-links.test.ts` passes
- [ ] `pnpm exec biome check AGENTS.md TESTING.md` exits 0
- [ ] `rg -n 'apps/dashboard && pnpm install' docs/content/guide/getting-started.mdx` matches
- [ ] `rg -n 'build:node:ci' docs/content/operate/deploy/self-host.mdx` matches
- [ ] `rg -n '^pnpm run build$|^pnpm run start$' docs/content/operate/deploy/self-host.mdx` returns nothing
- [ ] `git status --short` lists only the five in-scope files

## STOP conditions

- A cited line no longer matches because plan 140 (or another change) already
  rewrote the surrounding text.
- A doc fix would require changing app scripts or CI to stay truthful.
- Markdown link tests fail for a link this plan did not touch (pre-existing
  breakage) — report, do not fix silently.

## Maintenance notes

- `docs/content/**` is the source of truth; the docs site regenerates from it.
  If a future app (blog, landing) gets its own source-install guide, copy this
  "install in both places" pattern.
- Reviewer should check that no page still shows a root-only install before a
  dashboard command, and that the Node path never pairs a Cloudflare build with
  `start:node`.
