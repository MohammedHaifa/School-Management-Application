"use client"

import { LeaveActionDialog } from "@/components/leave/leave-action-dialog"

export function VisitorRejectDialog({
  open,
  onOpenChange,
  visitorName,
  pending = false,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  visitorName?: string | null
  pending?: boolean
  onConfirm: (reason: string) => void | Promise<void>
}) {
  return (
    <LeaveActionDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Reject visit"
      description={visitorName ? `Reject ${visitorName}? Reception will be told not to allow entry.` : "Reject this visit? Reception will be told not to allow entry."}
      confirmLabel="Reject"
      required
      pending={pending}
      destructive
      onConfirm={onConfirm}
    />
  )
}
