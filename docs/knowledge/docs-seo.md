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

## Worker and route rules

- **`head()` runs in the browser too.** The `$` route's `head()` runs again on
  client navigation, where `source` (the content collection) is not loaded.
  Anything that needs `source.getPage` goes in the server loader and reaches
  `head()` as plain data (for example `crumbPaths` for BreadcrumbList items).
  Calling `source` in `head()` broke every page in #4413 (`FX.join is not a
  function`); #4418 fixed it.
- **Breadcrumb items** link only to path prefixes that have a page, so no
  BreadcrumbList item points at a 404 (#4409).
- **Markdown negotiation** only happens for requests that reach the Worker.
  Prerendered pages are served from static assets, so `Accept: text/markdown`
  on them returns HTML; crawlers find the `.md` copy through the
  `rel="alternate"` link. Where no page exists, TanStack Start answers 406
  (`Only HTML requests are supported here`), never 500 (#4408).
- **Preview hosts** answer `/robots.txt` with `Disallow: /`: `/robots.txt` is in
  `run_worker_first` and `src/lib/robots-response.ts` picks the body (#4392).
- **The docs build is not a required check.** A docs change can merge with a
  red `Docs` workflow. Wait for it (it runs the smoke crawl) before merging
  anything under `apps/docs/`.
