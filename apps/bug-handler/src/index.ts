// Cloudflare Email Worker: Sentry alert mail -> Email Routing -> GitHub issue.
// Email Routing rule is set in the Cloudflare dashboard, not wrangler.
// Required secret: `wrangler secret put GITHUB_TOKEN` (issues:write).

import { isSenderAllowed, parseConfig } from './config'
import { buildIssue, createGitHubIssue } from './github-issue'
import { createLogger } from './log'
import { parseEmail } from './parse-email'

export interface Env {
  // When unset the worker accepts mail sent to any address.
  BUG_HANDLER_TARGET_ADDRESS?: string

  // "owner/repo"
  GITHUB_REPOSITORY?: string

  GITHUB_TOKEN?: string

  // Default: bug,sentry,automated
  BUG_ISSUE_LABELS?: string

  BUG_ISSUE_ASSIGNEES?: string

  BUG_ISSUE_TITLE_PREFIX?: string

  // Comma-separated allowed sender addresses / domains. Unset defaults to
  // Sentry's known sending domains (fail closed); "" rejects every sender;
  // "*" explicitly allows every sender.
  BUG_ALLOWED_SENDERS?: string

  GITHUB_API_BASE?: string
}

export default {
  async email(
    message: ForwardableEmailMessage,
    env: Env,
    ctx: ExecutionContext
  ): Promise<void> {
    const log = createLogger(crypto.randomUUID())
    try {
      const config = parseConfig(env as Record<string, string | undefined>)

      if (
        config.targetAddress &&
        message.to.toLowerCase() !== config.targetAddress.toLowerCase()
      ) {
        log.info('ignored_recipient', {
          to: message.to,
          expected: config.targetAddress,
        })
        return
      }

      const parsed = await parseEmail(message.raw)

      // 4. Sender allowlist check — use the SMTP envelope sender (message.from)
      //    which is what Cloudflare Email Routing validated at the protocol level,
      //    not the MIME From header which can be spoofed. Log sender + subject
      //    so operators notice when legitimate mail is being dropped (e.g.
      //    BUG_ALLOWED_SENDERS misconfigured, or Sentry changed its sending domain).
      if (!isSenderAllowed(message.from, config.allowedSenders)) {
        log.warn('rejected_sender', {
          sender: message.from,
          subject: parsed.subject,
          reason: 'not_allowlisted',
        })
        return
      }

      if (!config.githubRepo) {
        log.error('missing_config', { key: 'GITHUB_REPOSITORY' })
        return
      }
      if (!config.githubToken) {
        log.error('missing_config', { key: 'GITHUB_TOKEN' })
        return
      }

      const issue = buildIssue(parsed, config)

      // waitUntil: return promptly while the API call completes
      ctx.waitUntil(
        createGitHubIssue(issue, config).then((result) => {
          if (result.ok) {
            log.info('issue_created', { url: result.url })
          } else {
            log.error('github_api_error', {
              status: result.status,
              error: result.error,
            })
          }
        })
      )
    } catch (err) {
      // Never re-throw: avoids an unhandled rejection in the runtime.
      log.error('unexpected_error', {
        error: err instanceof Error ? err.message : String(err),
      })
    }
  },
}
