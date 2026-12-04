/**
 * Shown in place of Save on an instance setting that only the operator can
 * change (cloud). The panel keeps showing the effective value, disabled.
 */

import { cn } from '@/lib/utils'

export function OperatorManagedNotice({ className }: { className?: string }) {
  return (
    <p
      className={cn('text-xs text-muted-foreground', className)}
      data-operator-managed=""
    >
      Set by the operator. This value applies to scheduled alert checks and is
      read-only here.
    </p>
  )
}
