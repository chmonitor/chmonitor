# AGENTS.md

Canonical project instructions for every coding agent (Claude, Grok, Codex, Cursor).
`CLAUDE.md` is a stub that includes this file — edit **this** file only.

## Git Commit Convention

**IMPORTANT**: Every commit is authored by **duyet** with **duyetbot** as
co-author. The local git identity on agent machines is often `duyetbot`, so
set the author explicitly on every commit you create, in this repo and in
sibling repos (for example `chmonitor/launch`):
```
git commit --author="duyet <me@duyet.net>" ...

Co-Authored-By: duyetbot <bot@duyet.net>
```
Squash merges on GitHub already credit duyet as author; this rule matters for
any commit pushed directly.

Use semantic commit format with consistent scope for commit messages and PR titles. Keep wording simple. Never mention external design references, visual inspiration sites, or comparative platforms in commit messages, PR titles, or PR descriptions.

## Parallel subagents (default)

Split work into independent pieces and run them as **parallel subagents** by
default — one subagent per post, page, scene, package, or PR. Do it without
being asked; sequential work is the exception and needs a reason (step N
feeds step N+1, or two pieces touch the same file).

- Give each subagent a self-contained brief: goal, exact files it owns,
  constraints, and the check that proves it is done.
- Never let two subagents edit the same file. Split by file ownership.
- Shared tools need isolation: separate agent-browser sessions (for example
  `RELEASE_SHOTS_SESSION`), separate ports, separate output dirs.
- No `pnpm run build` / `bun build` inside parallel subagents (concurrent
  builds run out of memory). Build and test once after they finish.
- Subagents do not commit or push. The lead reviews, verifies, and commits.

### The lead is a manager, not an implementer

The main session plans, dispatches, reviews, and ships. It does not hand-edit
features. Every non-trivial task goes through this loop:

1. **Survey** — one read-only subagent per area returns ranked findings with
   `file:line` evidence, grouped into work packages by file ownership. Skip
   anything an open or recent PR already covers (`gh pr list`, `git log`).
2. **Implement** — one worktree subagent (`isolation: "worktree"`) per work
   package. The brief names the issue, the exact files it owns, the files it
   must not touch, the tests to add, and the commands that prove it.
3. **Verify** — a second subagent that did not write the code checks risky
   work before merge: anything touching auth, permissions, tokens, billing,
   per-user data, or SQL that runs on a customer cluster gets a read-only
   security/correctness review. SQL changes are run against a real ClickHouse
   (`clickhouse local` or a scratch server), not only unit-tested. Keep
   auto-merge off until the review is back; fix findings, then re-arm.
4. **Ship** — rebase onto `origin/main`, lint the touched files, push, open
   the PR, arm auto-merge, and keep a watcher merging green PRs and reporting
   red ones. Required checks green + `BLOCKED` only because of signed commits
   → `gh pr merge --squash --admin`.
5. **Audit after merging** — confirm `main` CI, the deploy, and production;
   run the revert check below over the merged commits.

Rules learned the hard way:

- **Rebase, never re-base by copying.** Ship a worktree branch with
  `git rebase origin/main` before squashing. Never `git reset --soft
  origin/main` on an older branch and never `git checkout <old-branch> --
  <files>` onto a newer `main`: both take the stale copy of every touched file
  and silently undo newer merges (this reverted a security fix in #3752).
- **Revert check after a merge wave:** for each merged commit, lines an
  earlier commit in the wave added that it removed and that are still missing
  on `main` must be an intended rewrite, not an accident.
- **One concern per PR.** Split a worker's diff by concern before shipping;
  a docs-only or test-only follow-up is its own PR.
- **Tests must type-check under `tsconfig.test.json`:** use
  `fileURLToPath(new URL('.', import.meta.url))`, not Bun-only
  `import.meta.dir`; no ES2018-only regex flags; cast `await res.json()`.
- **A test that passes vacuously is a bug** (`if (calls.length > 0) expect…`).
  Prove a new regression test fails on the old code before trusting it.
- **Generated docs data:** a change to built-in alert rules, agent tools, or
  env vars must run `bun scripts/gen-docs-data.ts` and document new env vars
  (`tests/repo/docs-data-sync.test.ts` fails otherwise).
- **`apps/dashboard` has its own `pnpm-lock.yaml`.** A dependency change in a
  `packages/*` workspace package also needs `pnpm install --lockfile-only` in
  `apps/dashboard`.
- **Read a worker's "decisions for you" before shipping.** Workers flag
  behaviour changes, skipped items, and choices outside their brief; resolve
  each (or ask) instead of shipping blind. Remove copy-pasted helpers they add
  in favour of one shared function.
- **`needs-design`:** post a design proposal on the issue with a recommended
  default per open question; implement only after the maintainer approves.

## PR Workflow

**Always auto-babysit PRs on this project.** After opening any PR, immediately arm
auto-merge (`gh pr merge --auto --squash`) and babysit it (`/github:babysit-pr`):
watch CI, fix failures, confirm the merge and production deploy. Do NOT ask the
user whether to babysit — just do it. Required checks are whatever branch
protection requires; `gh pr checks` is the source, not this file. Never hold a PR
for a non-required or externally broken check (for example `coverage-upload` when
Codecov's CDN is unreachable, #3647). `lint / lint` (Biome) is required: run
`npx biome check <touched files>` before pushing, especially with `--no-verify`.

**Stale bot-review gate (authorized override).** When a bot reviewer
(CodeRabbit / `coderabbitai[bot]`, Sourcery, Gemini) leaves a
`CHANGES_REQUESTED` that blocks merge, you are authorized to dismiss it and merge
**only when ALL of these hold**: every actionable point it raised is genuinely
fixed (or was stale / referenced pre-fix code), **all required CI checks are
green**, the branch is up to date with `main`, and the bot did not re-review
after you triggered it (push a new commit, then `@coderabbitai review` /
`@coderabbitai full review`, then a formal re-request — give it a few minutes).
Dismiss with
`gh api -X PUT repos/chmonitor/chmonitor/pulls/<n>/reviews/<id>/dismissals -f event=DISMISS -f message="<why each point is addressed>"`
(bot reviews use the `coderabbitai[bot]` login; there may be more than one to
dismiss). Do NOT dismiss a human reviewer's changes-requested, and never dismiss
to skip an unaddressed finding. To avoid the gate entirely, prefer
`request_changes_workflow: false` in CodeRabbit config so it only comments.

## Issue → research → PR

Every change starts as an **issue**, becomes **clear** through research, and
lands as a **PR**. Skipping a step is allowed; skipping silently is not.

1. **Issue.** One problem, one issue. State the observable symptom and the
   evidence (a log line, a `rg -n` hit, a failing check, a screenshot). No
   "improve X" or "add Y" without a symptom someone can recognise.
2. **Research — make it clear before addressing it.** Before writing any code,
   the issue must answer:
   - **Where** — the exact files/functions, named, with the line you start at.
   - **What** — the expected behaviour after the change, in one sentence a
     reviewer could disagree with.
   - **Verify** — the check that proves it. A test name, a CI check, a curl
     command with its expected output. If there is no verify path, that is the
     finding: the issue is not ready.
   - **Not already done** — searched open issues, open PRs, and `git log`.
   Write this into the issue body (or `research-<n>.md` in the desk run dir when
   the right output is a note, not a diff). Only then is it addressable.
3. **PR.** Branch `fix/<short>` or `feat/<short>`, one concern per PR, no
   drive-by renames, no drive-by formatting, no dependency bumps riding along.
   Description states the issue it closes, the verify path, and the blast
   radius. Arm auto-merge and babysit it.

**Research-only is a valid outcome.** A vague issue, a product decision, or a
finding whose right output is knowledge gets `research-<n>.md` and stops. Do not
open a weak PR to look productive, and do not guess a product decision at 02:00.

`needs-design` is a hard stop for every agent, desk included. It means a human
owes a decision; implementing it anyway is how a repo gets a rewrite nobody
asked for.

## Scheduled desk (herdr-desk plugin)

Config only: `.herdr-desk.json`. The Herdr plugin
(`herdr plugin install duyet/herdr-desk`) picks this workspace up automatically.
Do not put scheduler/spawn logic in this repo. The nine jobs, their schedules,
playbooks and silent-failure modes are in
[docs/knowledge/issue-desk.md](docs/knowledge/issue-desk.md).

**Check the desk before trusting it.** A desk that fails silently looks exactly
like a desk with nothing to do:

```sh
herdr plugin action invoke herdr-desk.status   # `Fails` column must be `-`
herdr plugin action invoke herdr-desk.last     # today's changes.md
```

`Fails` counts consecutive failed fires. A non-empty value is a broken job:
read the error in `herdr plugin action invoke herdr-desk.history` and fix it
before trusting any output from that job. `Next: -` means the cron can never
match — a config bug. Cron minutes are checked against the other desks on this
host, not just this repo.

**Auto-deployment** is not a job: `.github/workflows/cloudflare.yml` deploys the
dashboard on every push to `main` and runs `verify-deploy.ts` in the same
workflow. `local:prod` is the second pair of eyes. It may open a revert PR; it
may run `wrangler rollback` only when `CLOUDFLARE_API_TOKEN` **and**
`CHM_ALLOW_INSTANT_ROLLBACK=1` are both set, and only when service is down now —
and it must still open the revert PR afterwards so `main` and production
converge.

## Worktree hygiene

Never remove a worktree with uncommitted work: commit it to its own branch
first (a local `wip(...)` commit is fine). Prove a branch landed before deleting
it with a `git diff <branch> origin/main -- <touched files>`: `git branch
--merged main` is not evidence, because squash merges change the sha. One
worktree per issue, one branch per child, one PR per child: re-prompt a child
already working an issue instead of starting a second one. Desk worktrees are
disposable, without asking, once clean and landed. The per-class recipe (desk vs
`agent-*` vs stale-lock worktrees, and which ones have a Herdr Space) is in
[docs/herdr-desk/babysit-prs.md](docs/herdr-desk/babysit-prs.md) § Worktree
hygiene and [docs/knowledge/issue-desk.md](docs/knowledge/issue-desk.md) §
Worktrees.

## Project Overview

This is a monorepo ClickHouse monitoring dashboard. The primary (and only)
dashboard app is `apps/dashboard` (TanStack Start, as of v0.3). It connects to
ClickHouse instances and provides real-time insights into clusters through
system tables — metrics, query performance, table information, and cluster
health. App internals: [apps/dashboard/AGENTS.md](apps/dashboard/AGENTS.md).

## One codebase: Self-hosted (OSS) + Cloud (SaaS)

Cloud and self-hosted are the same code, split only by runtime configuration,
and the flag fails closed to OSS. Read
[docs/knowledge/cloud-saas-mode.md](docs/knowledge/cloud-saas-mode.md) before
changing it. Non-secret hosted config is `apps/dashboard/.env.production`
(+ `.env.preview`); secrets never live in committed `.env*`. `wrangler.toml`
declares no `[vars]` (guarded by `tests/repo/release-deploy-guards.test.ts`).
Never gate a core monitoring feature behind cloud mode. Demo hosts are public
and read-only.

## Skills

- End-user agent skill (published): `npx skills add chmonitor/chmonitor`
  (https://github.com/chmonitor/chmonitor).
- Project dev skills live in `.claude/skills/`, each backed by a
  `docs/knowledge/*.md` note. ClickHouse query-config rules:
  `.claude/skills/clickhouse-query-config/SKILL.md` and
  [docs/knowledge/query-config-format.md](docs/knowledge/query-config-format.md).
- The agent skills registry is generated and committed;
  `tests/repo/skills-registry-sync.test.ts` fails on a stale or hand-edited
  `apps/dashboard/src/lib/ai/agent/skills/registry.ts`. Dev-skill work must not
  regenerate it.

**Auto-improve project skills (standing instruction).** These skills are living
documents — keep them accurate as the codebase evolves, without being asked:

1. Whenever you add or change a durable UI pattern, design token, reusable
   component, onboarding/error convention, or cloud-vs-OSS behaviour, UPDATE the
   relevant skill **and** its `docs/knowledge/*.md` backing doc **in the same
   change** (treat a skill that drifts from the code as a bug).
2. Bump the `updated:` date in the knowledge doc; keep the skill `description`
   trigger list current so it still activates for the right requests.
3. When you discover a new cross-cutting convention worth enforcing, add it to
   the appropriate skill (or create a new `.claude/skills/<name>/SKILL.md`).

## Knowledge Graph

Developer-facing docs live in `docs/knowledge/` as a linked knowledge graph. Each note has frontmatter (`id`, `type`, `related`, `tags`) and cross-links to connected notes.

**Discovery order**: AGENTS.md → [docs/knowledge/README.md](docs/knowledge/README.md) → `grep -r "keyword" docs/knowledge/`

| Category | Document | Summary |
|----------|----------|---------|
| Architecture | [static-site-architecture.md](docs/knowledge/static-site-architecture.md) | TanStack Start + CF Worker; static shell, TanStack Query, `?host=0` routing |
| Architecture | [rust-wasm-performance.md](docs/knowledge/rust-wasm-performance.md) | WASM benchmarks: keep object transforms in TS |
| Architecture | [memory-optimization.md](docs/knowledge/memory-optimization.md) | Pooling, memoization, cache limits, monitoring |
| Operations | [deployment.md](docs/knowledge/deployment.md) | Docker + Cloudflare Workers dual deployment |
| Operations | [core-memory.md](docs/knowledge/core-memory.md) | Automation memory: code-smell scans, dead-code rules |
| Operations | [issue-desk.md](docs/knowledge/issue-desk.md) | The nine desk jobs and what each owns, repo-owned playbooks, the EISDIR outage that silenced 24 fires, worktree rules |
| Operations | [secret-rotation.md](docs/knowledge/secret-rotation.md) | Redeploy after `wrangler secret put` |
| Operations | [lockfile-security.md](docs/knowledge/lockfile-security.md) | Red `Dependabot Updates` = unpatched advisories; `scripts/audit-lockfiles.sh`, targeted lockfile refresh, pnpm 12 vs pinned 10.18 `libc` trap |
| Operations | [k8s-health-probes.md](docs/knowledge/k8s-health-probes.md) | /healthz (liveness, static) vs /api/healthz (readiness, CH-gated); startupProbe; :latest stale-image CrashLoop incident; non-helm manifest + migration prompt |
| Specs | [cloud-saas-mode.md](docs/knowledge/cloud-saas-mode.md) | One codebase, two products: cloud-mode flag, demo hosts for anon, welcome/setup, per-user D1 connections, connection-error classifier |
| Design | [product-design.md](docs/knowledge/product-design.md) | Design system + UX conventions: OKLCH tokens, shadcn rules, ChartCard/Container, EmptyState, graceful errors, ?host routing, file org (source of truth for the `product-design` skill) |
| Specs | [ai-insights.md](docs/knowledge/ai-insights.md) | AI Insights engine: collect→enrich→persist (findings store), cron + manual generation, stable-key dismissal, overview panel |
| Specs | [agent-eval.md](docs/knowledge/agent-eval.md) | Live promptfoo eval vs /api/v1/agent; AnyRouter llm-rubric; PR path filter |
| Specs | [metadata-db-optional-config.md](docs/knowledge/metadata-db-optional-config.md) | Metadata-DB-optional config: audit of the 12 D1-gated alert/settings stores, ENV + ConfigMap path for a DB-free deploy, precedence rule, read-only vs writable boundary, the `CHM_CONFIG_FILE` dead-config finding, and the corrected finding that `metadataDb.available` duplicates `lib/state-backend/config.ts` and is wrong in both directions |
| Specs | [agent-tool-catalog.md](docs/knowledge/agent-tool-catalog.md) | Agent tool catalog: `TOOL_CATALOG` side table, the core set, `search_tools` bound to the post-gate tool map, which anti-drift test catches what, and the measured schema-token cost |
| Specs | [mcp-server.md](docs/knowledge/mcp-server.md) | MCP server at /api/mcp: tools, setup, security |
| Specs | [agentstate-conversation-store.md](docs/knowledge/agentstate-conversation-store.md) | AgentState conversation backend: store priority, per-user external_id/tag isolation, append-only upsert, AI enrichment, backend/follow-ups routes |
| Specs | [query-config-format.md](docs/knowledge/query-config-format.md) | QueryConfig type, versioned SQL, BackgroundBar |
| Specs | [cluster-topology.md](docs/knowledge/cluster-topology.md) | Cluster topology SVG: layout pipeline, constant contracts, OKLCH `hsl(var())` gotcha, shared component, verification harness |
| Development | [component-ci-stability.md](docs/knowledge/component-ci-stability.md) | Cypress component-testing lessons for the two local specs; the `component-test` CI job was decommissioned in #1623 |
| Development | [conventions.md](docs/knowledge/conventions.md) | Coding conventions, file org, component patterns |
| Tools | [standalone-cli.md](docs/knowledge/standalone-cli.md) | `chm`/`chmonitor` Rust CLI: live TUI, local `add`/`ls`/`use`, dashboard API, `chm doctor`, channels |
| Development | [pstack-validation.md](docs/knowledge/pstack-validation.md) | Project-local pstack adapter, pinned upstream skills subtree, validation inventory, CI-first feature matrix, and evidence rules |
| Operations | [install-sh-bot-fight.md](docs/knowledge/install-sh-bot-fight.md) | curl install.sh 403 from Bot Fight Mode; GitHub raw workaround; `cf:allow-install-sh` |
| Design | [release-screenshots.md](docs/knowledge/release-screenshots.md) | Release images: privacy gate, one idea per image, branded frames, `render.mjs` to 2000x1250 WebP |
| Operations | [ch-version-onboarding.md](docs/knowledge/ch-version-onboarding.md) | New ClickHouse release audit: binary `system.columns` diff, `EXPLAIN` every config, scraper and `LTS_VERSIONS` traps, first dry run (26.9) |
| Specs | [agent-verification.md](docs/knowledge/agent-verification.md) | Question bank (`cases/questions.yaml`) + offline gate `question-bank.test.ts`; live drive via the `verify-agent` skill |
| Specs | [agent-tool-gates-formal.md](docs/knowledge/agent-tool-gates-formal.md) | Exhaustive tool-gate check over the real route composition; `disabledTools` vs `search_tools` finding |
| Specs | [query-attribution.md](docs/knowledge/query-attribution.md) | Who sent each query: SQL comment + `log_comment` carriers, email/demo/readonly rules, the client coverage guard, `scripts/verify-query-attribution.ts`, how Dashboard Usage parses it |
| Development | [alerting-validation.md](docs/knowledge/alerting-validation.md) | `bun scripts/verify-alerting.ts`: every rule SQL on a real ClickHouse (analyzer 0/1), real dispatch to every channel format, focused suites; when to run it and the pinned known gaps |
| Design | [docs-seo.md](docs/knowledge/docs-seo.md) | Docs page rules for search and AI answers: short `title` + `seoTitle`, answer-first openers, FAQ as headings (not accordions) → FAQPage JSON-LD, verify every fact |
| Operations | [release-automation.md](docs/knowledge/release-automation.md) | release-please per component, release body, CLI and Helm releases, and the pipeline checks: config test, stale-label script, one version per README line, Cargo.lock sync before publish |

### When to Write to Knowledge vs Memory

- **Write to `docs/knowledge/`**: rules, conventions, architecture decisions, past incidents, "always do X" instructions, non-obvious workflows
- **Write to session memory**: user profile, transient preferences, ephemeral task state

When the user says **"remember"** something — write it to `docs/knowledge/`, not memory. Memory is per-instance and invisible to teammates. Knowledge docs are versioned, grep-able, and indexed here.

## Commands

`pnpm` is the package manager (`pnpm@10.18.0`, via corepack; the `preinstall`
hook enforces it). `bun` is only the test runner (`bun test`) and a runtime for
`.ts` scripts. `package.json` is the source of every script; the essentials:

- Setup: `pnpm install` (plus `(cd apps/dashboard && pnpm install)` for the
  dashboard's own lockfile).
- Dev / verify: `pnpm run dev`, `pnpm run build` (Vite + `tsc --noEmit`),
  `pnpm run lint` (Biome), `pnpm run test`.
- Deploy (CI and local): `cd apps/dashboard && pnpm run cf:deploy`; set
  `CLOUDFLARE_API_TOKEN` (or `wrangler login`). Env and runtime-var mechanics:
  [docs/knowledge/deployment.md](docs/knowledge/deployment.md).
- Docs: `docs/content/**` is the committed source of truth; `apps/docs`
  regenerates its content collection from it on every build. Edit only
  `docs/content/**`.
- Keep `docs/content/guide/ai-agent.mdx` in sync with agent tools, skills and
  env vars (`apps/dashboard/src/lib/ai/agent/tools/tool-docs-sync.test.ts` pins
  the counts).
- Schema docs: `bun run scripts/build-ch-schema-docs.ts`.
- Code-smell/dead-code automation commands:
  [docs/knowledge/core-memory.md](docs/knowledge/core-memory.md).

## Architecture

TanStack Start (React 19, Vite, `@cloudflare/vite-plugin`) in `apps/dashboard`,
deployed as a Cloudflare Worker (`chmonitor-dash` → dash.chmonitor.dev), Docker,
or Kubernetes. TanStack Query for server state; `?host=0` selects the host.
App layout, routes and how-to guides: [apps/dashboard/AGENTS.md](apps/dashboard/AGENTS.md).

- Architecture decision: [docs/knowledge/static-site-architecture.md](docs/knowledge/static-site-architecture.md)
- Next.js history (do not resurrect legacy `app/` patterns): [docs/knowledge/tsr-migration.md](docs/knowledge/tsr-migration.md)
- ClickHouse schema compatibility: `docs/clickhouse-schemas/` and the `clickhouse-query-config` skill
- UI conventions: [docs/knowledge/product-design.md](docs/knowledge/product-design.md)
- Chart hook: `useChartData` takes `chartName` (not `name`). Request-info SQL dialog: beautify is off by default (very large queries render slowly); the user toggles it. Agent session metrics (agent settings sidebar): tokens, cost and tool calls aggregated from AI SDK messages by `useAgentSessionStats`.

## UI conventions

**Never customize `components/ui/` files directly.** They are shadcn/ui
components installed via the CLI; style at the usage site with `className` or
build a wrapper in `components/`. Rules and rationale:
[docs/knowledge/product-design.md](docs/knowledge/product-design.md) § shadcn/ui
rule and [docs/knowledge/conventions.md](docs/knowledge/conventions.md).

## Testing

`bun test` is the runner. `pnpm run test` runs the workspace suites, then the
dashboard suite; `pnpm run test:unit` and `pnpm run test:query-config` are the
narrow runs. Query-config tests run against real ClickHouse service containers
in CI. Component and e2e tests use Cypress.

## Environment Configuration

Required: `CLICKHOUSE_HOST`, `CLICKHOUSE_USER`, `CLICKHOUSE_PASSWORD`.
Everything else: `apps/dashboard/.env.example` and
`docs/content/reference/environment-variables.mdx`. Set the canonical `CHM_*`
name, never also its derived `VITE_*`.

## AI Agents

The agent subsystem lives at `apps/dashboard/src/lib/ai/agent/` and is built on
the **Vercel AI SDK** (not LangGraph). Its tool modules are assembled by
`tools/index.ts`, with `tools/catalog.ts` as the per-tool source of truth.
Details: [apps/dashboard/AGENTS.md](apps/dashboard/AGENTS.md) and
`docs/content/guide/ai-agent.mdx`.
