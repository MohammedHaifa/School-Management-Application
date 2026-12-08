"use client"

import { IndianRupee } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import type { HostelFeePreview } from "@/lib/api/hostel"

export function formatRupees(n: number | null | undefined) {
  return `₹${Number(n || 0).toLocaleString("en-IN")}`
}

export function HostelFeeQuoteCard({
  preview,
  isLoading,
}: {
  preview?: HostelFeePreview | null
  isLoading?: boolean
}) {
  const reason =
    preview?.reason === "no_allocation"
      ? "Pick a room to look up the annual hostel rent."
      : preview?.reason === "no_rate"
        ? "This room type is not priced yet. Allocate will not change the student fee."
        : preview?.roomType
          ? `From room type · ${preview.roomType.name}`
          : "Select a room to see the annual hostel charge."

  return (
    <Card>
      <CardContent className="space-y-2 pt-5">
        <Badge variant="secondary">Hostel fee</Badge>
        <p className="text-xs text-muted-foreground">Current annual amount</p>
        <p className="flex items-center gap-1 text-2xl font-semibold tracking-tight">
          <IndianRupee className="h-5 w-5 text-muted-foreground" />
          {isLoading ? "…" : preview?.amount == null ? "—" : Number(preview.amount).toLocaleString("en-IN")}
        </p>
        <p className="text-xs text-muted-foreground">{reason}</p>
        {preview?.currentAmount ? (
          <p className="text-xs text-muted-foreground">
            On the student fee now: {formatRupees(preview.currentAmount)}
            {preview.paid ? ` · paid ${formatRupees(preview.paid)}` : ""}
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}

export function HostelFeeConfirmDialog({
  open,
  onOpenChange,
  preview,
  pending,
  onKeep,
  onApply,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  preview?: HostelFeePreview | null
  pending?: boolean
  onKeep: () => void
  onApply: () => void
}) {
  const paid = Number(preview?.paid || 0)
  const next = Number(preview?.amount || 0)
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Update hostel fee?</AlertDialogTitle>
          <AlertDialogDescription>
            Room type changed
            {preview?.roomType ? ` to ${preview.roomType.name}` : ""}. The annual amount will be
            copied onto this student’s Hostel head.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground line-through">{formatRupees(preview?.currentAmount)}</span>
          <span>→</span>
          <span className="text-xl font-semibold text-primary">{formatRupees(preview?.amount)}</span>
        </div>
        {paid > 0 ? (
          <p className="text-xs text-muted-foreground">
            Already paid {formatRupees(paid)}. New balance would be {formatRupees(Math.max(0, next - paid))}.
            You can still override the amount on the student fee after this.
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            You can still override the amount on the student fee after this.
          </p>
        )}
        <AlertDialogFooter>
          <Button type="button" variant="outline" onClick={onKeep} disabled={pending}>
            Keep {formatRupees(preview?.currentAmount)}
          </Button>
          <Button type="button" onClick={onApply} disabled={pending}>
            Apply {formatRupees(preview?.amount)}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
