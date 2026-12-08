"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCancelStoreOrder } from "@/hooks/use-store"
import type { StoreOrder } from "@/lib/api/store"

interface CancelOrderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  order: StoreOrder | null
}

function collectedAmount(order: StoreOrder) {
  const outstanding = (order.dues || []).reduce(
    (sum, due) => sum + Number(due.totalDueAmount || 0) - Number(due.paidAmount || 0),
    0,
  )
  return Math.max(0, Number(order.totalAmount || 0) - outstanding)
}

export function CancelOrderDialog({ open, onOpenChange, order }: CancelOrderDialogProps) {
  const cancelOrder = useCancelStoreOrder()
  const [reason, setReason] = useState("Customer cancelled the sale")
  const [refundMethod, setRefundMethod] = useState("cash")

  if (!order) return null

  const refund = collectedAmount(order)

  const handleConfirm = async () => {
    try {
      await cancelOrder.mutateAsync({
        id: order.id,
        data: { reason, refundMethod },
      })
      onOpenChange(false)
    } catch {
      // toast from hook
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Cancel sale and refund</DialogTitle>
          <DialogDescription>
            This closes the sale, puts deducted stock back, cancels pending items, and writes off any store due.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
            {refund > 0 ? (
              <p>
                <span className="font-semibold">₹{refund.toFixed(2)}</span> was collected. Return this amount to the
                customer at the counter.
              </p>
            ) : (
              <p>No payment was collected on this sale. Nothing to hand back.</p>
            )}
          </div>

          {refund > 0 && (
            <div className="space-y-2">
              <Label>Refund method</Label>
              <Select value={refundMethod} onValueChange={setRefundMethod}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="bank_transfer">Bank transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="cancel-reason">Reason</Label>
            <Input
              id="cancel-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why is this sale being cancelled?"
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Keep sale
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirm}
            disabled={cancelOrder.isPending}
          >
            {cancelOrder.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {refund > 0 ? "Cancel and refund" : "Cancel sale"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
