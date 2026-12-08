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
import type { TransportFeePreview } from "@/lib/api/transportation"

export function formatRupees(n: number | null | undefined) {
  return `₹${Number(n || 0).toLocaleString("en-IN")}`
}

export function TransportFeeQuoteCard({
  preview,
  isLoading,
}: {
  preview?: TransportFeePreview | null
  isLoading?: boolean
}) {
  const reason =
    preview?.reason === "no_area"
      ? "This pickup has no area, so no chart amount yet."
      : preview?.reason === "no_category"
        ? "Choose a vehicle or category to look up the annual charge."
        : preview?.reason === "no_rate"
          ? "No chart amount for this area and vehicle type."
          : preview?.area && preview.category
            ? `From ${preview.area.name}${preview.area.distanceLabel ? ` · ${preview.area.distanceLabel}` : ""} × ${preview.category.name}`
            : "Select a pickup and vehicle type to see the annual charge."

  return (
    <Card>
      <CardContent className="space-y-2 pt-5">
        <Badge variant="secondary">Transportation fee</Badge>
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

export function TransportFeeConfirmDialog({
  open,
  onOpenChange,
  preview,
  pending,
  onKeep,
  onApply,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  preview?: TransportFeePreview | null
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
          <AlertDialogTitle>Update transportation fee?</AlertDialogTitle>
          <AlertDialogDescription>
            Pickup area or vehicle type changed. The chart amount
            {preview?.area && preview.category
              ? ` for ${preview.area.name} × ${preview.category.name}`
              : ""}{" "}
            will be copied onto this student’s Transportation head.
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
