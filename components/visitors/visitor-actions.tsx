"use client"

import { LogIn, LogOut, Check, X, Ban } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Can } from "@/components/shared/can"
import type { Visitor } from "@/lib/api/visitors"

export function visitorDisplayName(visitor: Visitor) {
  return visitor.visitorType === "registered" ? visitor.parentName : visitor.visitorName
}

export function canCheckInVisitor(visitor: Visitor) {
  return (
    visitor.status === "scheduled" &&
    (visitor.approvalStatus === "approved" || visitor.approvalStatus === "not_required")
  )
}

export function VisitorActions({
  visitor,
  pending,
  onCheckIn,
  onCheckOut,
  onApprove,
  onReject,
  onCancel,
}: {
  visitor: Visitor
  pending?: boolean
  onCheckIn: (visitor: Visitor) => void
  onCheckOut: (visitor: Visitor) => void
  onApprove: (visitor: Visitor) => void
  onReject: (visitor: Visitor) => void
  onCancel: (visitor: Visitor) => void
}) {
  if (visitor.status === "cancelled" || visitor.status === "checked_out") return null

  return (
    <div className="flex gap-1">
      <Can permission="visitors:check-in">
        {canCheckInVisitor(visitor) ? (
          <Button
            size="sm"
            variant="outline"
            className="h-8 px-2"
            onClick={() => onCheckIn(visitor)}
            disabled={pending}
          >
            <LogIn className="h-3.5 w-3.5" />
          </Button>
        ) : null}
        {visitor.status === "checked_in" ? (
          <Button
            size="sm"
            variant="outline"
            className="h-8 px-2"
            onClick={() => onCheckOut(visitor)}
            disabled={pending}
          >
            <LogOut className="h-3.5 w-3.5" />
          </Button>
        ) : null}
      </Can>
      <Can permission="visitors:approve">
        {visitor.canApprove ? (
          <>
            <Button
              size="sm"
              variant="outline"
              className="h-8 px-2 text-emerald-600"
              onClick={() => onApprove(visitor)}
              disabled={pending}
            >
              <Check className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 px-2 text-red-600"
              onClick={() => onReject(visitor)}
              disabled={pending}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </>
        ) : null}
      </Can>
      <Can permission="visitors:write">
        {visitor.status === "scheduled" ? (
          <Button
            size="sm"
            variant="outline"
            className="h-8 px-2 text-red-600"
            onClick={() => onCancel(visitor)}
            disabled={pending}
          >
            <Ban className="h-3.5 w-3.5" />
          </Button>
        ) : null}
      </Can>
    </div>
  )
}
