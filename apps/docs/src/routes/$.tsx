import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import browserCollections from 'collections/browser'
import { useFumadocsLoader } from 'fumadocs-core/source/client'
import { DocsLayout } from 'fumadocs-ui/layouts/docs'
import {
  DocsBody,
  DocsPage,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/docs/page'
import { Suspense } from 'react'
import { DocHero } from '@/components/doc-hero'
import { getMDXComponents } from '@/components/mdx'
import { SidebarFooter } from '@/components/sidebar-footer'
import { legacyDocsPath } from '@/lib/canonical-path'
import { baseOptions } from '@/lib/layout.shared'
import { readingMinutes } from '@/lib/reading-time'
import {
  buildDocJsonLd,
  extractFaq,
  jsonLdScript,
  pageTitles,
  ROBOTS_INDEX,
  readSeoFields,
  sectionLabel,
} from '@/lib/seo'
import { gitConfig, siteUrl } from '@/lib/shared'
import { getPageImage, slugsToMarkdownPath, source } from '@/lib/source'

export const Route = createFileRoute('/$')({
  component: Page,
  loader: async ({ params }) => {
    // Filter out empty segments so root path ('') maps to index slug ([]).
    const slugs = (params._splat?.split('/') ?? []).filter(Boolean)
    const data = await serverLoader({ data: slugs })
    await clientLoader.preload(data.path)
    return data
  },
  // Per-page title/description/canonical/OG/JSON-LD — overrides __root.tsx's
  // site-wide defaults (TanStack Router dedupes `title`/`meta` by
  // name/property, leaf route wins). Falls back to the generic copy for any
  // field frontmatter doesn't set.
  head: ({ loaderData }) => {
    // No loader data means the loader threw (unknown slug => notFound()).
    if (!loaderData) {
      return {
        meta: [
          { title: 'Page not found | chmonitor docs' },
          { name: 'robots', content: 'noindex' },
        ],
      }
    }
    const {
      title,
      description,
      canonicalUrl,
      ogImageUrl,
      markdownUrl,
      slugs,
      seoTitle,
      lastModified,
      updated,
      faq,
      crumbPaths,
    } = loaderData
    const ogImage = `${siteUrl}${ogImageUrl}`
    const titles = title ? pageTitles(title, seoTitle) : undefined
    const modified = lastModified ?? updated
    return {
      meta: [
        ...(titles
          ? [
              { title: titles.title },
              { property: 'og:title', content: titles.ogTitle },
              { name: 'twitter:title', content: titles.ogTitle },
              { property: 'og:image:alt', content: titles.ogTitle },
            ]
          : []),
        { property: 'og:type', content: 'article' },
        ...(modified
          ? [{ property: 'article:modified_time', content: modified }]
          : []),
        { property: 'og:url', content: canonicalUrl },
        { property: 'og:image', content: ogImage },
        { name: 'twitter:image', content: ogImage },
        ...(description
          ? [
              { name: 'description', content: description },
              { property: 'og:description', content: description },
              { name: 'twitter:description', content: description },
            ]
          : []),
        { name: 'robots', content: ROBOTS_INDEX },
      ],
      links: [
        { rel: 'canonical', href: canonicalUrl },
        {
          rel: 'alternate',
          type: 'text/markdown',
          href: `${siteUrl}${markdownUrl}`,
        },
      ],
      scripts: buildDocJsonLd({
        slugs,
        title: title ?? '',
        description,
        url: canonicalUrl,
        imageUrl: ogImage,
        dateModified: modified,
        faq,
        // head() also runs in the browser, where `source` is not loaded, so
        // the server loader resolves which prefixes have a page.
        hasPage: (prefix) => crumbPaths.includes(prefix.join('/')),
      }).map((entry) => jsonLdScript(entry)),
    }
  },
})

const serverLoader = createServerFn({ method: 'GET' })
  .validator((slugs: string[]) => slugs)
  .handler(async ({ data: slugs }) => {
    const page = source.getPage(slugs)
    if (!page) {
      // Old flat URL? Permanently redirect to its new home under a tab.
      const target = legacyDocsPath(`/${slugs.join('/')}`)
      if (target && source.getPage(target.split('/').filter(Boolean))) {
        throw redirect({ href: target, statusCode: 301 })
      }
      throw notFound()
    }
    const processed = await page.data.getText('processed')
    const { seoTitle, lastModified } = readSeoFields(page.data)
    return {
      path: page.path,
      slugs: page.slugs,
      seoTitle,
      lastModified,
      faq: extractFaq(processed),
      crumbPaths: page.slugs
        .map((_, i) => page.slugs.slice(0, i + 1))
        .filter((prefix) => source.getPage(prefix))
        .map((prefix) => prefix.join('/')),
      markdownUrl: slugsToMarkdownPath(page.slugs).url,
      ogImageUrl: getPageImage(page).url,
      pageTree: await source.serializePageTree(source.getPageTree()),
      title: page.data.title,
      description: page.data.description,
      canonicalUrl: `${siteUrl}${page.url}`,
      section: sectionLabel(page.slugs[0]),
      minutes: readingMinutes(processed),
      updated: frontmatterDate(page.data),
    }
  })

// Optional `updated:` frontmatter; omitted from the hero when absent.
function frontmatterDate(data: object): string | undefined {
  const value = (data as { updated?: unknown }).updated
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return typeof value === 'string' ? value : undefined
}

type HeroData = {
  markdownUrl: string
  path: string
  section?: string
  minutes: number
  updated?: string
}

const clientLoader = browserCollections.docs.createClientLoader({
  component(
    { toc, frontmatter, default: MDX },
    { markdownUrl, path, section, minutes, updated }: HeroData
  ) {
    return (
      // Two heading levels (h2/h3) in the TOC; deeper ones made it run past
      // the viewport on long pages.
      <DocsPage toc={toc.filter((item) => item.depth <= 3)}>
        <DocHero
          section={section}
          title={frontmatter.title}
          description={frontmatter.description}
          minutes={minutes}
          updated={updated}
        >
          <div
            data-article-actions
            className="flex flex-row flex-wrap items-center gap-2"
          >
            <MarkdownCopyButton
              markdownUrl={markdownUrl}
              className="max-md:min-h-11"
            />
            <ViewOptionsPopover
              markdownUrl={markdownUrl}
              githubUrl={`https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/docs/content/${path}`}
              className="max-md:min-h-11 max-md:min-w-11"
            />
          </div>
        </DocHero>
        <DocsBody>
          <MDX components={getMDXComponents()} />
        </DocsBody>
      </DocsPage>
    )
  },
})

function Page() {
  const { path, pageTree, markdownUrl, section, minutes, updated } =
    useFumadocsLoader(Route.useLoaderData())
  return (
    <DocsLayout
      {...baseOptions()}
      tree={pageTree}
      // Sections are switched with Fumadocs' built-in sidebar tabs dropdown,
      // auto-generated from the `root: true` folders — the single section
      // switcher. tabMode stays default ('auto') so it renders inside the
      // sidebar and keeps the tree scoped to the active section. Version lives
      // once in the footer; no custom banner so the sidebar stays compact.
      // Nav links use `on: 'nav'` so Home/Dashboard + section shortcuts stay
      // in the header without duplicating into the sidebar tab strip.
      sidebar={{
        footer: <SidebarFooter />,
      }}
    >
      <Suspense>
        {clientLoader.useContent(path, {
          markdownUrl,
          path,
          section,
          minutes,
          updated,
        })}
      </Suspense>
    </DocsLayout>
  )
}
