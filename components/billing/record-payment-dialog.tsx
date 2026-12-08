"use client"

import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { Loader2 } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useRecordBillingPayment } from "@/hooks/use-billing"
import type { BillingInstallment, BillingPaymentMethod } from "@/lib/api/billing"

interface RecordPaymentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tenantId: string
  installments: BillingInstallment[]
}

export function RecordPaymentDialog({ open, onOpenChange, tenantId, installments }: RecordPaymentDialogProps) {
  const recordPayment = useRecordBillingPayment(tenantId)
  const openOnes = installments.filter((row) => row.status !== "paid")
  const defaultInstallment = openOnes[0]?.id || ""

  const { register, handleSubmit, reset, setValue, watch } = useForm({
    defaultValues: {
      amount: openOnes[0]?.remaining || 0,
      paidAt: new Date().toISOString().slice(0, 10),
      method: "upi" as BillingPaymentMethod,
      reference: "",
      notes: "",
      installmentId: defaultInstallment,
    },
  })

  useEffect(() => {
    if (!open) return
    reset({
      amount: openOnes[0]?.remaining || 0,
      paidAt: new Date().toISOString().slice(0, 10),
      method: "upi",
      reference: "",
      notes: "",
      installmentId: defaultInstallment,
    })
  }, [open, defaultInstallment, reset])

  const method = watch("method")
  const installmentId = watch("installmentId")

  const onSubmit = async (values: {
    amount: number
    paidAt: string
    method: BillingPaymentMethod
    reference: string
    notes: string
    installmentId: string
  }) => {
    await recordPayment.mutateAsync({
      amount: Number(values.amount),
      paidAt: values.paidAt,
      method: values.method,
      reference: values.reference || undefined,
      notes: values.notes || undefined,
      installmentId: values.installmentId || undefined,
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Record payment</DialogTitle>
          <DialogDescription>Log a subscription payment received from the school.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Installment</Label>
            <Select value={installmentId} onValueChange={(value) => setValue("installmentId", value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select installment" />
              </SelectTrigger>
              <SelectContent>
                {openOnes.map((row) => (
                  <SelectItem key={row.id} value={row.id}>
                    #{row.sequence} · ₹{row.remaining.toLocaleString("en-IN")} remaining
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="amount">Amount (₹)</Label>
              <Input id="amount" type="number" min={1} step="0.01" {...register("amount", { valueAsNumber: true })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="paidAt">Date</Label>
              <Input id="paidAt" type="date" {...register("paidAt")} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Method</Label>
            <Select value={method} onValueChange={(value) => setValue("method", value as BillingPaymentMethod)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="upi">UPI</SelectItem>
                <SelectItem value="neft">NEFT / bank</SelectItem>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="cheque">Cheque</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="reference">Reference</Label>
            <Input id="reference" placeholder="UTR / cheque no." {...register("reference")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Input id="notes" placeholder="Optional" {...register("notes")} />
          </div>
          {openOnes.length === 0 && (
            <p className="text-sm text-muted-foreground">All installments for this year are paid.</p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={recordPayment.isPending || openOnes.length === 0}>
              {recordPayment.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save payment
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
