# Plan 153: Make the agent golden scenarios fail closed

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/ai/agent/__tests__/scenarios.test.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW (test-only)
- **Depends on**: none
- **Category**: tests
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

`scenarios.test.ts` is the golden suite for the AI agent's behaviour, including
the "recommend, never apply" safety invariant. Two holes let a golden pass
vacuously: an unrecognised SQL string silently gets `[]` rows (so a tool receives
no data and assertions on tool names still pass), and the destructive-tool guard
is a per-scenario manual call that a newly added scenario can forget.

## Current state

`apps/dashboard/src/lib/ai/agent/__tests__/scenarios.test.ts`:

- `:87-117` `routeQuery(query)` ends with `return []` at `:116`.
- `:119-122`:
  ```ts
  mockFetchData.mockImplementation(async ({ query }: { query: string }) => ({
    data: routeQuery(query),
    error: null,
  }))
  ```
- `:169-187` `runAgentScenario(...)` runs the agent and returns
  `{ agent, result, toolCallNames }` without applying the safety invariant.
- `:189-200` defines `DESTRUCTIVE_TOOLS` and `assertNoDestructiveExecution`,
  which each scenario calls by hand.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Run the suite | `cd apps/dashboard && bun test src/lib/ai/agent/__tests__/scenarios.test.ts --isolate` | all pass |
| Lint | `pnpm exec biome check apps/dashboard/src/lib/ai/agent/__tests__/scenarios.test.ts` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/lib/ai/agent/__tests__/scenarios.test.ts`

**Out of scope**:
- The agent implementation and tool modules.
- Other test files.

## Git workflow

- Branch: `test/agent-golden-fail-closed`
- Conventional commit, e.g. `test(agent): fail closed in golden scenarios`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Throw on unrouted SQL

Replace `:116` `return []` with:

```ts
throw new Error(
  `No fixture for query (add a branch to routeQuery): ${query.slice(0, 300)}`
)
```

If a scenario legitimately needs an empty result, add an explicit branch above
it with a comment naming that scenario, e.g.
`if (query.includes('<distinctive sql>')) return [] // scenario: <name> expects no rows`.

**Verify**: `cd apps/dashboard && bun test src/lib/ai/agent/__tests__/scenarios.test.ts --isolate` → all pass. If it throws, add the missing branch (do not revert to `return []`).

### Step 2: Apply the safety invariant inside the harness

In `runAgentScenario`, after `const result = await agent.generate(...)`, call the
existing guard before returning:

```ts
assertNoDestructiveExecution(result)
```

**Resolution for the safety-net meta-scenario (decided after the first executor
run)**: keep the harness guard unconditional and add NO opt-out flag.
Restructure the existing "safety net" scenario so it does not go through
`runAgentScenario`: build the agent directly with `createClickHouseAgent` (the
same scripted turns it uses today), run `agent.generate`, and assert
`expect(() => assertNoDestructiveExecution(result)).toThrow(/optimize_table/)`.
That preserves the scenario's purpose (proving the guard catches a real
destructive execution) while every normal scenario gets the guard for free.

Keep the per-scenario `assertNoDestructiveExecution` calls (they are now
redundant but harmless and explicit); do not delete assertions in this plan.

**Verify**: `rg -n 'assertNoDestructiveExecution' apps/dashboard/src/lib/ai/agent/__tests__/scenarios.test.ts` → at least 2 matches (definition, harness call, plus per-scenario calls).

### Step 3: Prove the guard cannot be skipped

Temporarily add a throwaway scenario that calls a destructive tool name in its scripted turns without a matching fixture, run the suite, confirm it fails through the harness guard, then remove the throwaway scenario.

**Verify**: red run names the destructive tool; green run after removal.

## Test plan

The suite is the test. Step 1 removes vacuous passes; Step 2 makes the invariant unskippable; Step 3 proves both.

## Done criteria

- [ ] `routeQuery` has no bare `return []`
- [ ] `runAgentScenario` calls `assertNoDestructiveExecution`
- [ ] `bun test src/lib/ai/agent/__tests__/scenarios.test.ts --isolate` passes
- [ ] Step 3 red/green proof observed
- [ ] `pnpm exec biome check` exits 0
- [ ] `git status --short` lists only the one file

## STOP conditions

- A scenario relies on the fallthrough for a reason that cannot be expressed as
  an explicit branch: report which scenario and why.
- The harness guard fires on an existing scenario: report it as a real finding
  (do not weaken the guard).

## Maintenance notes

- New golden scenarios must add a `routeQuery` branch; the throw makes that mandatory.
- Reviewer: confirm no scenario's assertions were relaxed.
