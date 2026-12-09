/**
 * The script test suites must actually run in CI.
 *
 * The dashboard `test` script globs `src/` only, so a `*.test.ts` under
 * `apps/dashboard/scripts` or `scripts` is invisible to every runner unless a
 * CI step names the directory. Those suites cover deploy projection,
 * cron-trigger coupling and post-deploy probe classification: failures that
 * are silent in production. Wiring them is a gate, not a habit.
 *
 * This test reads .github/workflows/test.yml and fails if either directory
 * loses its step. Adding a new `*.test.ts` under those directories needs no
 * change here: the directory command picks it up.
 */

import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

interface Step {
  run?: string
  'working-directory'?: string
}

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..')

const workflow = Bun.YAML.parse(
  readFileSync(join(ROOT, '.github/workflows/test.yml'), 'utf8')
) as { jobs: Record<string, { steps: Step[] }> }

const steps = workflow.jobs['unit-tests'].steps

/** Every `*.test.ts` under a directory, recursively. */
function testFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(resolve(ROOT, dir), {
    withFileTypes: true,
  })) {
    const target = join(dir, entry.name)
    if (entry.isDirectory()) testFiles(target, found)
    else if (entry.name.endsWith('.test.ts')) found.push(target)
  }
  return found
}

/**
 * Whether a step runs the script suite from `workingDirectory` (undefined =
 * repo root). Both steps run the same command, so the working directory is
 * the only thing that says which tree they cover.
 */
function runsScriptTests(workingDirectory?: string): boolean {
  return steps.some(
    (step) =>
      step.run?.trim() === 'bun test scripts --isolate' &&
      step['working-directory'] === workingDirectory
  )
}

describe('script tests run in the required unit-tests job', () => {
  test('dashboard script tests have a step', () => {
    expect(runsScriptTests('apps/dashboard')).toBe(true)
  })

  test('root script tests have a step', () => {
    expect(runsScriptTests(undefined)).toBe(true)
  })

  // A step wired to a directory with no tests would pass vacuously; pin that
  // both directories still hold the suites the steps exist for.
  test('both script directories have tests to run', () => {
    expect(testFiles('apps/dashboard/scripts').length).toBeGreaterThan(0)
    expect(testFiles('scripts').length).toBeGreaterThan(0)
  })
})
