# Plan 171: Replace the literal NUL byte in cloud-hooks observability

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/cloud-hooks/src/observability.ts`
> A mismatch against the excerpt below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

`apps/cloud-hooks/src/observability.ts` contains a raw 0x00 byte inside the exception-fingerprint separator. Tooling treats the file as binary (`file` reports `data`; editors and some diff/grep paths need `-a`), so a future edit can silently strip the separator and change every exception fingerprint, re-filing all known exceptions as new GitHub issues.

## Current state

- `apps/cloud-hooks/src/observability.ts:70`:
  `` `${script}\0${normalized}` `` where `\0` is a literal NUL byte in the file, not an escape.
- Measured: `wc -c` → 8390; `tr -d '\0' | wc -c` → 8389; `file` → `data`.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Byte check | `wc -c apps/cloud-hooks/src/observability.ts` | 8389 |
| File type | `file apps/cloud-hooks/src/observability.ts` | ASCII text (not `data`) |
| cloud-hooks tests | `cd apps/cloud-hooks && bun test src/ --isolate` | pass |

## Scope

**In scope**:
- `apps/cloud-hooks/src/observability.ts` (line 70 only)
- `apps/cloud-hooks/src/observability.test.ts` (create if absent)

**Out of scope**:
- The fingerprint algorithm or any other file.

## Git workflow

- Branch: `fix/observability-nul-byte`
- Conventional commit, e.g. `fix(cloud-hooks): escape the NUL separator in fingerprints`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Replace the literal byte with an escape

The byte is not editable through normal text editing. Use:

```bash
bun -e "const f='apps/cloud-hooks/src/observability.ts'; const s=await Bun.file(f).text(); if(!s.includes('\u0000')) process.exit(1); await Bun.write(f, s.split('\u0000').join('\\\\u0000'))"
```

Then inspect the line: it must read `` `${script}\u0000${normalized}` `` (the
six-character escape), and the runtime string must be unchanged.

**Verify**: `wc -c apps/cloud-hooks/src/observability.ts` → 8389; `file ...` → ASCII text; `rg -n -a 'u0000' apps/cloud-hooks/src/observability.ts` → the separator line; `rg -n -a -P '\x00' apps/cloud-hooks/src/observability.ts` → no match.

### Step 2: Pin the fingerprint

Add `observability.test.ts` (or extend it) with:
- two different script/normalized pairs produce different fingerprints,
- the separator cannot be forged by concatenation: `fingerprint('a','bc') !== fingerprint('ab','c')` (this is exactly what the NUL separator guarantees),
- a golden value for one fixed input so a future separator change fails loudly.

Find the exported function with `rg -n 'fingerprint' apps/cloud-hooks/src/observability.ts`.

**Verify**: `cd apps/cloud-hooks && bun test src/ --isolate` → pass, including the new cases.

## Test plan

The separator-uniqueness case is the regression test: it fails if the escape is ever stripped back to plain concatenation.

## Done criteria

- [ ] The file is ASCII text (no NUL byte)
- [ ] Runtime fingerprint unchanged for existing inputs (golden test)
- [ ] cloud-hooks tests pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- The NUL appears more than once (report all locations before changing).
- `bun -e` cannot round-trip the file (then use `perl -0pi -e 's/\x00/\\\\u0000/g'` and re-verify bytes).

## Maintenance notes

- Never put a literal control byte in source; use escapes.
