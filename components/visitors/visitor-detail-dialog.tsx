"use client"

import { format } from "date-fns"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import type { Visitor } from "@/lib/api/visitors"
import { VisitorActions } from "@/components/visitors/visitor-actions"

function stamp(value?: string | null) {
  if (!value) return "—"
  return format(new Date(value), "d MMM yyyy, HH:mm")
}

export function VisitorDetailDialog({
  visitor,
  open,
  onOpenChange,
  pending,
  onCheckIn,
  onCheckOut,
  onApprove,
  onReject,
  onCancel,
}: {
  visitor: Visitor | null
  open: boolean
  onOpenChange: (open: boolean) => void
  pending?: boolean
  onCheckIn?: (visitor: Visitor) => void
  onCheckOut?: (visitor: Visitor) => void
  onApprove?: (visitor: Visitor) => void
  onReject?: (visitor: Visitor) => void
  onCancel?: (visitor: Visitor) => void
}) {
  if (!visitor) return null
  const name =
    visitor.visitorType === "registered" ? visitor.parentName : visitor.visitorName
  const kids = visitor.students || []

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{name || "Visitor"}</DialogTitle>
          <DialogDescription>
            {visitor.visitorType === "registered" ? "Parent visit" : "Walk-in"} · {visitor.purposeName || "No purpose"}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline" className="capitalize">{visitor.approvalStatus.replace(/_/g, " ")}</Badge>
            <Badge variant="outline" className="capitalize">{visitor.status.replace(/_/g, " ")}</Badge>
          </div>
          <Row label="Phone" value={visitor.visitorPhone} />
          <Row label="Host" value={visitor.pointOfContactName} />
          <Row label="Expected" value={stamp(visitor.expectedAt)} />
          <Row label="Check in" value={stamp(visitor.checkInTime)} />
          <Row label="Check out" value={stamp(visitor.checkOutTime)} />
          {visitor.rejectionReason ? <Row label="Rejection" value={visitor.rejectionReason} /> : null}
          {visitor.description ? <Row label="Notes" value={visitor.description} /> : null}
          {kids.length > 0 ? (
            <div>
              <p className="text-xs text-muted-foreground">Students</p>
              <ul className="mt-1 space-y-1">
                {kids.map((s) => (
                  <li key={s.id}>
                    {s.firstName} {s.lastName}
                    {s.gradeName ? ` · ${s.gradeName}` : ""}
                    {s.sectionName ? ` ${s.sectionName}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {visitor.approvedByName ? (
            <Row label="Approved by" value={`${visitor.approvedByName} · ${stamp(visitor.approvedAt)}`} />
          ) : null}
          {onCheckIn && onCheckOut && onApprove && onReject && onCancel ? (
            <div className="pt-2">
              <VisitorActions
                visitor={visitor}
                pending={pending}
                onCheckIn={onCheckIn}
                onCheckOut={onCheckOut}
                onApprove={onApprove}
                onReject={onReject}
                onCancel={onCancel}
              />
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value || "—"}</span>
    </div>
  )
}
