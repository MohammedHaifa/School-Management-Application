"use client"

import { useEffect, useMemo, useState } from "react"
import { useForm } from "react-hook-form"
import { motion } from "framer-motion"
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  IndianRupee,
  Loader2,
  RotateCcw,
  Search,
} from "lucide-react"
import { format } from "date-fns"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { DatePickerInput } from "@/components/ui/date-picker"
import { useCreateRefund, usePayments } from "@/hooks/use-fees"
import { useDebounce } from "@/hooks/use-debounce"
import type { CreateRefundRequest, FeePayment } from "@/lib/api/fees"
import { cn } from "@/lib/utils"

interface CreateRefundDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

function studentLabel(payment: FeePayment) {
  const s = payment.studentFee?.enrollment?.student
  return `${s?.firstName || ""} ${s?.lastName || ""}`.trim() || "Student"
}

function refundableAmount(payment: FeePayment) {
  return Math.max(0, (payment.amountPaid || 0) - (payment.refundedAmount || 0))
}

export function CreateRefundDialog({ open, onOpenChange }: CreateRefundDialogProps) {
  const createRefund = useCreateRefund()
  const [search, setSearch] = useState("")
  const debouncedSearch = useDebounce(search.trim(), 350)
  const [showFilters, setShowFilters] = useState(false)
  const [hierarchy, setHierarchy] = useState<{
    courseId?: string
    gradeId?: string
    sectionId?: string
  }>({})
  const [fromDate, setFromDate] = useState<Date | undefined>()
  const [toDate, setToDate] = useState<Date | undefined>()
  const [selectedPayment, setSelectedPayment] = useState<FeePayment | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
  } = useForm<CreateRefundRequest>({
    defaultValues: {
      refundDate: format(new Date(), "yyyy-MM-dd"),
    },
  })

  const refundAmount = watch("amount")

  const hasHierarchy = Boolean(hierarchy.courseId || hierarchy.gradeId || hierarchy.sectionId)
  const hasDateFilter = Boolean(fromDate || toDate)
  const canSearch = debouncedSearch.length >= 2 || hasHierarchy || hasDateFilter

  const filters = useMemo(() => {
    const next: Record<string, string> = {
      refundableOnly: "true",
      limit: "20",
    }
    if (debouncedSearch.length >= 2) next.q = debouncedSearch
    if (hierarchy.courseId) next.courseId = hierarchy.courseId
    if (hierarchy.gradeId) next.gradeId = hierarchy.gradeId
    if (hierarchy.sectionId) next.sectionId = hierarchy.sectionId
    if (fromDate) next.from = format(fromDate, "yyyy-MM-dd")
    if (toDate) next.to = format(toDate, "yyyy-MM-dd")
    return next
  }, [debouncedSearch, hierarchy, fromDate, toDate])

  const { data: paymentsData, isFetching, isError } = usePayments(filters, {
    enabled: open && canSearch,
  })

  const payments: FeePayment[] = paymentsData || []

  useEffect(() => {
    if (!open) {
      setSearch("")
      setShowFilters(false)
      setHierarchy({})
      setFromDate(undefined)
      setToDate(undefined)
      setSelectedPayment(null)
      reset({ refundDate: format(new Date(), "yyyy-MM-dd") })
    }
  }, [open, reset])

  const onSubmit = async (data: CreateRefundRequest) => {
    if (!selectedPayment?.id) return
    try {
      await createRefund.mutateAsync({
        ...data,
        paymentId: selectedPayment.id,
      })
      reset()
      setSelectedPayment(null)
      onOpenChange(false)
    } catch {
      // toast from mutation
    }
  }

  const handleClose = () => {
    onOpenChange(false)
  }

  const selectPayment = (payment: FeePayment) => {
    setSelectedPayment(payment)
    setValue("paymentId", payment.id)
    const max = refundableAmount(payment)
    if (max > 0) setValue("amount", max)
  }

  const clearSelection = () => {
    setSelectedPayment(null)
    setValue("paymentId", "")
    setValue("amount", undefined as unknown as number)
  }

  const refundable = selectedPayment ? refundableAmount(selectedPayment) : 0
  const isOverRefund = selectedPayment && refundAmount && Number(refundAmount) > refundable

  return (
    <Dialog open={open} onOpenChange={(next) => !next && handleClose()}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-[560px]">
        <DialogHeader className="space-y-0 border-b px-6 py-5 text-left">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-destructive/20 to-destructive/10 ring-1 ring-destructive/20">
              <RotateCcw className="h-6 w-6 text-destructive" />
            </div>
            <div>
              <DialogTitle className="text-xl">Process Refund</DialogTitle>
              <DialogDescription>
                Find the fee payment by receipt, student, or class — then refund what remains.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
            {!selectedPayment ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Find payment</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Receipt no., student name, roll, admission, enrollment ID…"
                      className="h-11 pl-9"
                      autoFocus
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Type at least 2 characters, or use filters below. Only payments with refundable balance are shown.
                  </p>
                </div>

                <div className="rounded-xl border border-border/60">
                  <button
                    type="button"
                    onClick={() => setShowFilters((v) => !v)}
                    className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm font-medium hover:bg-muted/40"
                  >
                    <span>Filters (class & date)</span>
                    <ChevronDown
                      className={cn("h-4 w-4 text-muted-foreground transition-transform", showFilters && "rotate-180")}
                    />
                  </button>
                  {showFilters && (
                    <div className="space-y-3 border-t border-border/60 px-3 py-3">
                      <HierarchicalFilter
                        filters={["courses", "grades", "sections"]}
                        values={hierarchy}
                        onChange={setHierarchy}
                        allowAll
                        autoSelectFirst={false}
                        persistFilters={false}
                        compact
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label className="text-xs text-muted-foreground">From date</Label>
                          <DatePickerInput
                            value={fromDate}
                            onChange={(d) => setFromDate(d || undefined)}
                            placeholder="From"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs text-muted-foreground">To date</Label>
                          <DatePickerInput
                            value={toDate}
                            onChange={(d) => setToDate(d || undefined)}
                            placeholder="To"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-medium">Matching payments</Label>
                  {!canSearch ? (
                    <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-border/70 px-4 text-center text-sm text-muted-foreground">
                      Start typing a receipt or student, or open filters to narrow by class/date.
                    </div>
                  ) : isFetching ? (
                    <div className="flex h-32 items-center justify-center rounded-xl border border-border/60 text-sm text-muted-foreground">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Searching…
                    </div>
                  ) : isError ? (
                    <div className="flex h-32 items-center justify-center rounded-xl border border-border/60 px-4 text-center text-sm text-destructive">
                      Could not load payments. Try again.
                    </div>
                  ) : payments.length === 0 ? (
                    <div className="flex h-32 items-center justify-center rounded-xl border border-border/60 px-4 text-center text-sm text-muted-foreground">
                      No refundable payments match. Check receipt number or try another student.
                    </div>
                  ) : (
                    <div className="max-h-64 space-y-0 overflow-y-auto rounded-xl border border-border/60">
                      {payments.map((payment) => {
                        const left = refundableAmount(payment)
                        return (
                          <button
                            key={payment.id}
                            type="button"
                            onClick={() => selectPayment(payment)}
                            className="flex w-full items-start justify-between gap-3 border-b border-border/50 px-3 py-3 text-left last:border-b-0 hover:bg-muted/50"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium">{studentLabel(payment)}</p>
                              <p className="truncate font-mono text-xs text-muted-foreground">
                                {payment.receiptNumber || payment.id.slice(0, 8)}
                                {payment.transactionId ? ` · ${payment.transactionId}` : ""}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {payment.paymentDate
                                  ? format(new Date(payment.paymentDate), "d MMM yyyy")
                                  : "—"}
                                {" · "}
                                <span className="capitalize">
                                  {payment.paymentMethod?.replaceAll("_", " ")}
                                </span>
                                {" · paid ₹"}
                                {(payment.amountPaid || 0).toLocaleString("en-IN")}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">
                                ₹{left.toLocaleString("en-IN")}
                              </p>
                              <p className="text-[11px] text-muted-foreground">refundable</p>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-5"
              >
                <div className="flex items-start justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-4">
                  <div className="min-w-0">
                    <p className="font-semibold">{studentLabel(selectedPayment)}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {selectedPayment.receiptNumber || "—"}
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground">Paid</p>
                        <p className="font-semibold">₹{selectedPayment.amountPaid?.toLocaleString("en-IN")}</p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground">Refundable</p>
                        <p className="font-semibold text-amber-700 dark:text-amber-400">
                          ₹{refundable.toLocaleString("en-IN")}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground">Method</p>
                        <p className="font-medium capitalize">
                          {selectedPayment.paymentMethod?.replaceAll("_", " ")}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-muted-foreground">Date</p>
                        <p className="font-medium">
                          {selectedPayment.paymentDate
                            ? format(new Date(selectedPayment.paymentDate), "d MMM yyyy")
                            : "—"}
                        </p>
                      </div>
                    </div>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={clearSelection}>
                    Change
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="amount" className="text-sm font-medium">
                      Refund amount <span className="text-destructive">*</span>
                    </Label>
                    <div className="relative">
                      <IndianRupee className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="amount"
                        type="number"
                        placeholder="0"
                        min={0.01}
                        step="0.01"
                        max={refundable}
                        className="h-10 pl-9"
                        {...register("amount", {
                          valueAsNumber: true,
                          required: true,
                          min: { value: 0.01, message: "Amount must be greater than 0" },
                          validate: (v) =>
                            !selectedPayment ||
                            Number(v) <= refundable ||
                            `Cannot exceed ₹${refundable.toLocaleString("en-IN")}`,
                        })}
                      />
                    </div>
                    {isOverRefund && (
                      <p className="flex items-center gap-1 text-xs text-destructive">
                        <AlertCircle className="h-3 w-3" />
                        Exceeds refundable ₹{refundable.toLocaleString("en-IN")}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Max ₹{refundable.toLocaleString("en-IN")}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="refundDate" className="text-sm font-medium">
                      Refund date
                    </Label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="refundDate"
                        type="date"
                        className="h-10 pl-9"
                        {...register("refundDate")}
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reason" className="text-sm font-medium">
                    Reason <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="reason"
                    placeholder="e.g. Fee adjustment, duplicate payment, withdrawal…"
                    className="h-10"
                    {...register("reason", { required: "Reason is required" })}
                  />
                </div>
              </motion.div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 border-t px-6 py-4">
            <p className="text-xs text-muted-foreground">
              {selectedPayment ? (
                <>
                  <CheckCircle2 className="mr-1 inline h-3 w-3 text-emerald-500" />
                  Payment selected
                </>
              ) : (
                <>
                  <AlertCircle className="mr-1 inline h-3 w-3 text-amber-500" />
                  Select a payment to continue
                </>
              )}
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={
                  !selectedPayment ||
                  createRefund.isPending ||
                  !!isOverRefund
                }
                className="min-w-[140px]"
              >
                {createRefund.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing…
                  </>
                ) : (
                  <>
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Process refund
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
