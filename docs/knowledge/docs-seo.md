---
id: docs-seo
title: Docs SEO and answer-engine conventions
type: reference
status: active
updated: 2026-12-03
tags:
  - docs
  - seo
  - aeo
related:
  - release-automation
---

# Docs SEO and answer-engine conventions

How a page in `docs/content/**` should look so search engines rank it and AI
assistants quote it correctly. Set in the December 2026 pass (#4378–#4383).

## Frontmatter

- `title:` is both the sidebar label and the page H1. Keep it short (≤ 40 chars).
- `seoTitle:` (optional) is the search-result title, ≤ 50 chars, no site suffix.
  The page renders `<seoTitle> | chmonitor`; without it, `<title> | chmonitor docs`.
  Add it when `title` lacks the term people search for. Keep it unique.
- `description:` 110–155 chars, answer-first, unique. Never over 160.
- Quote values that contain `: `. Double-quoted YAML escapes (`\"`) and
  single-quoted `''` are both decoded by `apps/docs/scripts/sync-docs.mjs`.
- Do not hand-write dates. `lastModified` comes from `git log` at build time
  (the docs job checks out with `fetch-depth: 0`).
- Never rename or move a file: URLs are permanent.

## Body

- No body `# H1`.
- The first paragraph answers "what is this / how do I do X" in one or two plain
  sentences. No "Part of the … guide." openers, no marketing words.
- Before renaming a heading, `rg` its slug across `docs/`, `apps/dashboard/src`,
  `apps/docs/src`, README files and skills. Keep linked headings.
- FAQs are plain headings, never `<Accordion>` (accordion answers are not in the
  rendered HTML, so crawlers and assistants cannot read them):

  ```md
  ## FAQ
  ### Does chmonitor write to my cluster?
  No. ...
  ```

  `apps/docs/src/lib/seo.ts` turns any `## FAQ` / `## … questions` section with
  `###` headings ending in `?` into FAQPage JSON-LD. Add an FAQ only where people
  really ask questions; link `/reference/faq` instead of copying it.

## Site

- Every doc page emits TechArticle + BreadcrumbList JSON-LD, a canonical, a
  `<link rel="alternate" type="text/markdown">` to its `.md` URL, and
  `max-snippet:-1` robots. `llms.txt` follows llmstxt.org; `robots.txt` allows
  the AI search and assistant crawlers explicitly.
- `apps/docs/scripts/smoke-crawl.mjs` checks one `<h1>`, title and description
  length, canonical, JSON-LD parse and the markdown alternate. It warns by default;
  `SMOKE_STRICT_SEO=1` makes it fail.

## Accuracy

Every env var, command, setting and number must be checked against the code or a
real ClickHouse (`clickhouse local`) before it is written. The December pass found
invented or stale names (`CLICKHOUSE_VERIFY_CERT`, `LLM_BASE_URL`,
`background_merge_scheduling_pool_size`, `ExternalAggregationWrittenRows`) and
wrong defaults (`parts_to_delay_insert` is 1000, not 150 or 3000).

## Known gap

Preview hosts still serve the production `robots.txt`: `/robots.txt` is excluded
from `run_worker_first`, so the preview branch in `apps/docs/src/start.ts` never runs.
