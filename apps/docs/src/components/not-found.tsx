import { Link } from '@tanstack/react-router'

export function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4 text-center px-4">
      <h1 className="text-4xl font-bold text-fd-foreground">404</h1>
      <p className="text-fd-muted-foreground text-lg">Page not found</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <a
          href="/guide/getting-started"
          className="px-4 py-2 rounded-lg bg-fd-primary text-fd-primary-foreground font-medium text-sm"
        >
          Getting started
        </a>
        <Link
          to="/"
          className="px-4 py-2 rounded-lg border font-medium text-sm text-fd-foreground"
        >
          Docs home
        </Link>
      </div>
    </div>
  )
}
