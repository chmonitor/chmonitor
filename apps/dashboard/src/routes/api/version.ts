import { createFileRoute } from '@tanstack/react-router'

import { env } from 'cloudflare:workers'
import { APP_VERSION } from '@/lib/whats-new/app-version'

export const Route = createFileRoute('/api/version')({
  server: {
    handlers: {
      GET: () => {
        const bindings = env as Record<string, string | undefined>
        return Response.json({ ui: bindings.APP_VERSION ?? APP_VERSION })
      },
    },
  },
})
