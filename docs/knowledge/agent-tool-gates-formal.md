---
id: agent-tool-gates-formal
title: Agent tool gates, exhaustive check
type: spec
status: active
updated: 2026-12-21
tags:
  - ai
  - agent
  - security
  - verification
  - formal
related:
  - agent-tool-catalog
  - agent-verification
  - cloud-saas-mode
---

# Agent tool gates, exhaustive check

`apps/dashboard/src/lib/ai/agent/__tests__/tool-gate.formal-check.test.ts` runs
the real route composition for every request shape in a finite domain. The
steps are:

1. resolver;
2. `actions` permission;
3. `createClickHouseAgent`;
4. `createAllTools` (removes `disabledTools`, then binds `search_tools`);
5. `agent.tools`.

The domain has 5,632 shapes for write and integration safety and 2,048 for
search honesty. The owning skill is
`.claude/skills/verify-agent-tool-gates/SKILL.md`. It holds the properties,
the coverage table, the sync commit, and the instructions for telling a real
bug from a modelling error.

Run it with
`cd apps/dashboard && bun test ./src/lib/ai/agent/__tests__/tool-gate.formal-check.test.ts`
(about 35 s). The `*.test.ts` name makes the required `unit-tests` job discover
it with `bun test src/` on every PR. The fast 18-cell
`create-all-tools-gate.test.ts` also stays in CI.

## Why enumeration, not TLA+

The gate is a pure function of a finite request shape, with no concurrency.
Running the real functions over every shape checks the code itself. A TLA+
model would check a hand copy of it.

## Finding (2026-10-23, fixed)

`search_tools` was bound inside `createAllTools()` before `filterTools()`
applied the request's `disabledTools`, so a disabled tool was still advertised
as callable and `callable_tool_count` was one too high per disabled tool
(counterexample: `disabledTools: ['query']`). Fixed by passing `disabledTools`
into `createAllTools()` so the filter runs before binding; the check is now a
plain `test`.
