"use client"

import { useState } from "react"
import { format } from "date-fns"
import { CheckCircle2, Download, Loader2, Printer, Receipt } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { printDocumentsApi } from "@/lib/api/print-documents"
import { toast } from "sonner"
import type { FeePayment } from "@/lib/api/fees"

interface ViewPaymentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  payment: FeePayment | null
  /** After counter collection: success copy + Done returns to the list */
  variant?: "view" | "success"
  onDone?: () => void
}

export function ViewPaymentDialog({
  open,
  onOpenChange,
  payment,
  variant = "view",
  onDone,
}: ViewPaymentDialogProps) {
  const [busy, setBusy] = useState<"print" | "download" | null>(null)
  const isSuccess = variant === "success"

  if (!payment) return null

  const studentName = [payment.studentFee?.enrollment?.student?.firstName, payment.studentFee?.enrollment?.student?.lastName]
    .filter(Boolean)
    .join(" ")
  const receipt =
    payment.receiptNumber ||
    `RCP-${payment.paymentDate ? format(new Date(payment.paymentDate), "yyyyMMdd") + "-" : ""}${payment.id.replace(/-/g, "").slice(0, 8).toUpperCase()}`

  const handleDownload = async () => {
    try {
      setBusy("download")
      await printDocumentsApi.feeReceipt(payment.id)
      toast.success("Receipt downloaded")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not download receipt")
    } finally {
      setBusy(null)
    }
  }

  const handlePrint = async () => {
    try {
      setBusy("print")
      await printDocumentsApi.printFeeReceipt(payment.id)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not print receipt")
    } finally {
      setBusy(null)
    }
  }

  const handleOpenChange = (next: boolean) => {
    onOpenChange(next)
    // Done, X, or overlay dismiss in success mode returns to the list.
    if (!next && isSuccess) onDone?.()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 ring-1 ring-emerald-500/20">
              {isSuccess ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              ) : (
                <Receipt className="h-5 w-5 text-emerald-600" />
              )}
            </div>
            <div>
              <DialogTitle>{isSuccess ? "Payment recorded" : "Payment receipt"}</DialogTitle>
              <DialogDescription>
                {isSuccess
                  ? "Print or download the receipt for the parent, then continue to the list."
                  : "Collection record for this fee payment"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 rounded-xl border bg-card p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Receipt</p>
              <p className="font-mono text-lg font-semibold">{receipt}</p>
            </div>
            <p className="text-sm text-muted-foreground">
              {payment.paymentDate ? format(new Date(payment.paymentDate), "d MMM yyyy") : "—"}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Student</p>
              <p className="font-medium">{studentName || "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Amount</p>
              <p className="font-semibold">₹{payment.amountPaid?.toLocaleString("en-IN")}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Method</p>
              <p className="capitalize">{payment.paymentMethod?.replaceAll("_", " ")}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Status</p>
              <p className="capitalize">{payment.status}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Term</p>
              <p>{payment.term?.name || "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Transaction ID</p>
              <p className="font-mono text-xs">{payment.transactionId || "—"}</p>
            </div>
          </div>
          {payment.remarks && (
            <p className="text-xs text-muted-foreground">Note: {payment.remarks}</p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {isSuccess && (
            <Button type="button" variant="ghost" disabled={!!busy} onClick={() => handleOpenChange(false)}>
              Done
            </Button>
          )}
          <Button type="button" variant="outline" disabled={!!busy} onClick={handleDownload}>
            {busy === "download" ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            {busy === "download" ? "Preparing…" : "Download PDF"}
          </Button>
          <Button type="button" disabled={!!busy} onClick={handlePrint}>
            {busy === "print" ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Printer className="mr-2 h-4 w-4" />
            )}
            {busy === "print" ? "Preparing…" : "Print"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
