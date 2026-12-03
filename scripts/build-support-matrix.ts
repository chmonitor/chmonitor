#!/usr/bin/env bun

/**
 * Generator for the ClickHouse platform support matrix
 *
 * Usage:
 *   bun scripts/build-support-matrix.ts
 *
 * Writes to:
 *   docs/content/reference/support-matrix.mdx
 *   docs/versions/v0.3/reference/support-matrix.mdx
 */

import { LTS_VERSIONS, SUPPORTED_MAJOR_VERSIONS } from './ch-schema/constants'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

type SupportLevel = 'supported' | 'best-effort' | 'untested'

type Flavor = {
  name: string
  level: SupportLevel
  notes: string
}

/**
 * What each level means:
 *   supported   — tested in CI or known to work; issues are treated as bugs
 *   best-effort — expected to work but not systematically tested; best-effort fixes
 *   untested    — architecture is compatible but no coverage exists
 */
const FLAVORS: Flavor[] = [
  {
    name: 'ClickHouse OSS',
    level: 'supported',
    notes: 'Primary target. Tested in CI against LTS releases.',
  },
  {
    name: 'Altinity Stable',
    level: 'best-effort',
    notes: 'API-compatible with OSS; community-reported issues only.',
  },
  {
    name: 'ClickHouse Cloud',
    level: 'best-effort',
    notes:
      'Compatible via HTTPS connector; some system tables may be restricted by service tier.',
  },
  {
    name: 'chDB',
    level: 'untested',
    notes: 'Embeds ClickHouse but exposes a different interface. Not tested.',
  },
  {
    name: 'CHProxy',
    level: 'untested',
    notes:
      'Protocol-level proxy; dashboard connects to the upstream cluster directly, not through CHProxy.',
  },
]

// Expand major versions into representative minor version strings.
// We list LTS versions first (they are the recommended deployment targets),
// then append the current major heads for non-LTS majors.
function buildVersionList(): string[] {
  const ltsSet = new Set<string>(LTS_VERSIONS)

  const result: string[] = [...LTS_VERSIONS]

  for (const major of SUPPORTED_MAJOR_VERSIONS) {
    // If no LTS entry for this major exists yet, represent it as `<major>.x`
    const hasLts = [...ltsSet].some((v) => v.startsWith(`${major}.`))
    if (!hasLts) {
      result.push(`${major}.x`)
    }
  }

  return result
}

const LEVEL_SYMBOL: Record<SupportLevel, string> = {
  supported: '✓',
  'best-effort': '◐',
  untested: '—',
}

const LEVEL_LABEL: Record<SupportLevel, string> = {
  supported: 'Supported',
  'best-effort': 'Best-effort',
  untested: 'Untested',
}

function isLts(version: string): boolean {
  return (LTS_VERSIONS as readonly string[]).includes(version)
}

function render(versions: string[]): string {
  const now = new Date().toISOString().split('T')[0]

  const flavorHeader = FLAVORS.map((f) => f.name).join(' | ')
  const flavorSeparator = FLAVORS.map(() => ':---:').join(' | ')

  const rows = versions.map((ver) => {
    const tag = isLts(ver) ? ' (LTS)' : ''
    const cells = FLAVORS.map((f) => LEVEL_SYMBOL[f.level]).join(' | ')
    return `| ${ver}${tag} | ${cells} |`
  })

  const legendRows = FLAVORS.map(
    (f) =>
      `| ${LEVEL_SYMBOL[f.level]} ${LEVEL_LABEL[f.level]} | **${f.name}** | ${f.notes} |`
  )

  // Fumadocs MDX: frontmatter + Callout/Cards (do not emit a top-level # title;
  // the page title comes from frontmatter).
  return `---
description: "ClickHouse versions chmonitor supports: LTS releases ${LTS_VERSIONS[0]} to ${LTS_VERSIONS[LTS_VERSIONS.length - 1]} on ClickHouse OSS, plus best-effort Altinity, ClickHouse Cloud, chDB and CHProxy notes."
icon: Grid3x3
title: ClickHouse platform support matrix
seoTitle: "ClickHouse versions supported by chmonitor"
---

chmonitor supports ClickHouse major versions ${[...SUPPORTED_MAJOR_VERSIONS].join(', ')} on ClickHouse OSS, and targets the LTS releases (${LTS_VERSIONS.join(', ')}). It connects over the HTTP interface and reads system tables, so other distributions work to the extent they expose the same tables.

{/* Auto-generated: edit scripts/build-support-matrix.ts and run \`bun scripts/build-support-matrix.ts\`. Last generated: ${now}. */}

## Support levels

| Symbol | Level | Meaning |
|:---:|:---|:---|
| ${LEVEL_SYMBOL.supported} | **Supported** | Tested in CI or known to work end-to-end. Regressions are treated as bugs and fixed promptly. |
| ${LEVEL_SYMBOL['best-effort']} | **Best-effort** | Expected to work based on API compatibility. Not systematically tested. Issues are investigated but fixes are not guaranteed. |
| ${LEVEL_SYMBOL.untested} | **Untested** | Architecture may be compatible but no test coverage exists. Use at your own risk. |

## Versions × distributions

| Version | ${flavorHeader} |
|:---|${flavorSeparator}|
${rows.join('\n')}

## Distribution notes

| Symbol | Distribution | Notes |
|:---:|:---|:---|
${legendRows.join('\n')}

<Callout type="info" title="LTS versions are the recommended target">
Long-term support (LTS) releases — currently ${LTS_VERSIONS.join(', ')} — are the recommended deployment targets. They receive patches for a longer period from the ClickHouse team and are the versions exercised in CI. Supported major version series: ${[...SUPPORTED_MAJOR_VERSIONS].join(', ')}.
</Callout>

## Related

<Cards>
  <Card title="Enable system tables" href="/guide/getting-started/clickhouse-enable-system-tables" description="Turn on the ClickHouse logs and system tables the dashboard reads." />
  <Card title="FAQ" href="/reference/faq" description="Answers on missing tables, connection errors, and version quirks." />
  <Card title="Connection presets" href="/reference/connection-presets" description="Least-privilege ClickHouse users for the dashboard." />
</Cards>
`
}

function writeFile(path: string, content: string) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content, 'utf8')
  console.log(`  wrote ${path}`)
}

function main() {
  console.log('ClickHouse Platform Support Matrix Generator\n')

  const versions = buildVersionList()
  console.log(`  versions: ${versions.join(', ')}`)
  console.log(`  flavors:  ${FLAVORS.map((f) => f.name).join(', ')}\n`)

  const content = render(versions)

  const outputs = [
    'docs/content/reference/support-matrix.mdx',
    'docs/versions/v0.3/reference/support-matrix.mdx',
  ]

  for (const output of outputs) {
    writeFile(output, content)
  }

  console.log('\n✓ Support matrix generated successfully!')
}

main()
