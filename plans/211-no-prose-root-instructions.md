# Plan 211: No-prose pass on the always-on root instructions

> **Executor instructions**: Follow /home/duyet/.claude/plugins/cache/cursor-plugins/pstack/0.15.51/skills/no-prose/SKILL.md exactly (read it first, plus the poteto-mode principle it names: encode-lessons-in-structure). Run every verification command and confirm the expected result. If a "STOP conditions" item occurs, stop and report. The reviewer maintains `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- AGENTS.md CLAUDE.md` (CLAUDE.md should be the stub that includes AGENTS.md).

## Status

- **Priority**: P2
- **Effort**: M-L
- **Risk**: MED-HIGH (AGENTS.md is every agent's entry point)
- **Depends on**: none
- **Category**: dx
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

AGENTS.md is ~65 KB of always-on context. It mixes short stable rules with long architecture narratives that docs/knowledge already owns, so every agent pays for the duplication on every turn. The no-prose skill's rule is to enforce what can be enforced, delete what restates code, and keep only irreducible operational and judgment guardrails.

## Current state

- `AGENTS.md` (~65 KB) is the canonical instruction file; `CLAUDE.md` is a 117-byte stub that includes it.
- `docs/knowledge/**` is the knowledge graph AGENTS.md indexes.
- `.cursor/skills/verify-chmonitor` is the verification skill.
- Existing checks: `apps/dashboard/src/__tests__/ui-conventions.test.ts`, `tests/repo/*`, Biome, the query-config audit, `mock-module-restore.test.ts`.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Sizes | `wc -c AGENTS.md CLAUDE.md` | before/after recorded |
| Links | `bun test tests/repo/markdown-links.test.ts` | pass |
| Repo tests | `bun test tests/repo --isolate` | pass |
| Dashboard conventions | `cd apps/dashboard && bun test src/__tests__/ui-conventions.test.ts --isolate` | pass |

## Scope

**In scope**: `AGENTS.md`, `CLAUDE.md`, and `.cursor/rules/**` if present.
**Out of scope**: `docs/knowledge/**` content (move text there only when it is already duplicated there; never delete a fact that exists nowhere else), any app source.

## Git workflow

- Branch: `docs/no-prose-root`
- Conventional commit: `docs: shrink the always-on root instructions`
- No push, no PR.

## Steps

### Step 1: Inventory and classify

Record both files' byte sizes. Classify every *claim* (not whole files) as: restates code/types/scripts, mechanically enforceable, or irreducible judgment/operational rule. Produce the table in your report.

**Verify**: the report has per-claim classes and the before sizes.

### Step 2: Enforce first, then delete

1. Delete claims that restate code, types, package scripts, or rules an existing linter/test already enforces. Before each deletion, run the check that enforces it (name it).
2. For at least one remaining mechanically enforceable claim, add the check instead of the prose. Good candidates: rules about `components/ui/**`, `docs/content` being the source of truth, or `hostId` being required. Extend the narrowest existing test (`ui-conventions.test.ts` or a `tests/repo/*` file), verify it FAILS on a real violation (make one temporarily, revert), then delete the prose.
3. Never delete an operational, runtime, or security guardrail (deploy rules, release rules, secret rules, demo invariants) unless real enforcing code exists and passes.
4. Move long architecture narratives that already exist in `docs/knowledge/**` to a one-line pointer. Do not move anything that is not already there.
5. Keep the knowledge-graph index working: every relative link must stay valid.

**Verify**: `bun test tests/repo --isolate` and `bun test tests/repo/markdown-links.test.ts` pass after each group of edits.

### Step 3: Ablation

The full blinded ablation (3 conditions x 3 replicates, judge model) is not run in this plan; state that explicitly in the report with the reason (needs a multi-condition eval harness). For surviving prose, list it ranked by value so the maintainer can run the eval later.

**Verify**: the report has a "surviving prose" section, or states that zero prose survived.

## Done criteria

- [ ] Byte sizes before/after recorded for AGENTS.md and CLAUDE.md
- [ ] At least one prose rule converted to a passing check (red proof shown)
- [ ] No operational/security rule removed without enforcing code
- [ ] Every relative link still resolves; repo tests pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- A rule has no enforcing check and is operational/security: keep it and report.
- A section is referenced from another doc (`rg -n '<heading>' docs/ .cursor/ .claude/`): keep a pointer.
- AGENTS.md would drop below a size where the remaining instructions still make sense (judge by section coverage, not the number): report instead of forcing.
- Removing prose would require changing app code: report.

## Maintenance notes

- New always-on rules should be a check first, a sentence second.
- The ablation eval remains the honest gate for the surviving judgment calls.
