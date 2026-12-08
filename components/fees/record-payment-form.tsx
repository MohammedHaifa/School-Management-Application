"use client"

import { useEffect, useMemo, useState } from "react"
import { useForm } from "react-hook-form"
import { useRouter } from "next/navigation"
import { format } from "date-fns"
import {
  AlertCircle,
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  Globe,
  IndianRupee,
  Loader2,
  Search,
  Smartphone,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ViewPaymentDialog } from "@/components/fees/view-payment-dialog"
import { useCreatePayment, useStudentFee, useStudentFees } from "@/hooks/use-fees"
import type { CreatePaymentRequest, FeePayment, StudentFee } from "@/lib/api/fees"
import { cn } from "@/lib/utils"

function unwrapPayment(result: unknown): FeePayment | null {
  if (!result || typeof result !== "object") return null
  const root = result as { data?: unknown; id?: string }
  const candidate = root.data && typeof root.data === "object" ? root.data : root
  if (candidate && typeof candidate === "object" && "id" in candidate && typeof (candidate as FeePayment).id === "string") {
    return candidate as FeePayment
  }
  return null
}

const paymentMethods = [
  { value: "cash", label: "Cash", icon: Banknote, color: "text-emerald-600", ring: "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" },
  { value: "upi", label: "UPI", icon: Smartphone, color: "text-violet-600", ring: "border-violet-500 bg-violet-50 dark:bg-violet-950/30" },
  { value: "bank_transfer", label: "Bank", icon: Building2, color: "text-blue-600", ring: "border-blue-500 bg-blue-50 dark:bg-blue-950/30" },
  { value: "cheque", label: "Cheque", icon: CreditCard, color: "text-purple-600", ring: "border-purple-500 bg-purple-50 dark:bg-purple-950/30" },
  { value: "card", label: "Card", icon: Smartphone, color: "text-orange-600", ring: "border-orange-500 bg-orange-50 dark:bg-orange-950/30" },
  { value: "online", label: "Online", icon: Globe, color: "text-cyan-600", ring: "border-cyan-500 bg-cyan-50 dark:bg-cyan-950/30" },
]

function studentName(fee: StudentFee) {
  const student = fee.enrollment?.student
  return `${student?.firstName || ""} ${student?.lastName || ""}`.trim() || "Student"
}

function studentMeta(fee: StudentFee) {
  const parts = [
    fee.enrollment?.rollNumber ? `Roll ${fee.enrollment.rollNumber}` : null,
    fee.enrollment?.student?.admissionNumber || null,
    fee.enrollment?.section?.grade?.gradeName && fee.enrollment?.section?.sectionName
      ? `${fee.enrollment.section.grade.gradeName} · ${fee.enrollment.section.sectionName}`
      : fee.enrollment?.section?.sectionName || null,
  ].filter(Boolean)
  return parts.join(" · ")
}

function defaultTermId(fee: StudentFee | null) {
  if (!fee?.terms?.length) return fee?.overdueTerm?.id || ""
  return (
    fee.overdueTerm?.id ||
    fee.terms.find((term) => new Date(term.dueDate) <= new Date())?.id ||
    fee.terms[0]?.id ||
    ""
  )
}

export function RecordPaymentForm({ studentFeeId }: { studentFeeId?: string | null }) {
  const router = useRouter()
  const { data: studentFeesData, isLoading: listLoading } = useStudentFees()
  const { data: presetFeeRes } = useStudentFee(studentFeeId || null)
  const createPayment = useCreatePayment()
  const [receiptOpen, setReceiptOpen] = useState(false)
  const [recordedPayment, setRecordedPayment] = useState<FeePayment | null>(null)

  const assignedFees = useMemo(
    () => (studentFeesData || []).filter((fee) => !fee.isSectionDefault),
    [studentFeesData],
  )

  const [search, setSearch] = useState("")
  const [selectedStudentFee, setSelectedStudentFee] = useState<StudentFee | null>(null)
  const [termId, setTermId] = useState("")
  const [paymentMethod, setPaymentMethod] = useState("")
  const query = search.trim()
  const canSearch = query.length >= 2

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm<CreatePaymentRequest>({
    defaultValues: { paymentDate: format(new Date(), "yyyy-MM-dd") },
  })

  const applyStudentFee = (selected: StudentFee | null) => {
    setSelectedStudentFee(selected)
    setValue("studentFeeId", selected?.id || "")
    const nextTerm = defaultTermId(selected)
    setTermId(nextTerm)
    setValue("termId", nextTerm || undefined)
    setValue("amountPaid", selected && selected.balance > 0 ? Number(selected.balance) : (undefined as unknown as number))
    if (selected) setSearch(studentName(selected))
  }

  const clearStudent = () => {
    applyStudentFee(null)
    setSearch("")
    setPaymentMethod("")
    setValue("paymentMethod", "")
  }

  useEffect(() => {
    const fromApi = (presetFeeRes as { data?: StudentFee } | StudentFee | undefined)
    const preset =
      fromApi && "data" in fromApi && fromApi.data && "enrollmentId" in fromApi.data
        ? fromApi.data
        : (fromApi as StudentFee | undefined)
    if (preset?.id && !preset.isSectionDefault) {
      applyStudentFee(preset)
      return
    }
    if (studentFeeId && assignedFees.length) {
      const match = assignedFees.find((fee) => fee.id === studentFeeId)
      if (match) applyStudentFee(match)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetFeeRes, studentFeeId, assignedFees])

  const filteredFees = useMemo(() => {
    if (!canSearch || selectedStudentFee) return []
    const q = query.toLowerCase()
    return assignedFees.filter((fee) => {
      const name = studentName(fee).toLowerCase()
      const roll = String(fee.enrollment?.rollNumber || "").toLowerCase()
      const admission = String(fee.enrollment?.student?.admissionNumber || "").toLowerCase()
      return name.includes(q) || roll.includes(q) || admission.includes(q)
    })
  }, [assignedFees, canSearch, query, selectedStudentFee])

  const paymentProgress = selectedStudentFee
    ? Math.round((selectedStudentFee.totalPaid / Math.max(selectedStudentFee.totalNegotiatedFee, 1)) * 100)
    : 0

  const goToPaymentsList = () => {
    setReceiptOpen(false)
    setRecordedPayment(null)
    router.push("/fee-payments")
  }

  const onSubmit = async (data: CreatePaymentRequest) => {
    if (!selectedStudentFee?.id || !termId || !paymentMethod) return
    try {
      const result = await createPayment.mutateAsync({
        ...data,
        studentFeeId: selectedStudentFee.id,
        termId,
        paymentMethod,
      })
      const payment = unwrapPayment(result)
      if (payment?.id) {
        // Prefer API payload; fall back to form context if nested joins are thin.
        const term = selectedStudentFee.terms?.find((t) => t.id === termId)
        setRecordedPayment({
          ...payment,
          studentFee: payment.studentFee ?? {
            id: selectedStudentFee.id,
            totalActualFee: selectedStudentFee.totalActualFee,
            totalNegotiatedFee: selectedStudentFee.totalNegotiatedFee,
            enrollment: selectedStudentFee.enrollment
              ? {
                  id: selectedStudentFee.enrollment.id,
                  rollNumber: selectedStudentFee.enrollment.rollNumber,
                  student: selectedStudentFee.enrollment.student
                    ? {
                        id: selectedStudentFee.enrollment.student.id,
                        firstName: selectedStudentFee.enrollment.student.firstName,
                        lastName: selectedStudentFee.enrollment.student.lastName,
                      }
                    : null,
                }
              : null,
          },
          term:
            payment.term ??
            (term
              ? { id: term.id, name: term.name, dueDate: term.dueDate, sortOrder: term.sortOrder ?? 0 }
              : null),
        })
        setReceiptOpen(true)
        return
      }
      goToPaymentsList()
    } catch {
      // toast from hook
    }
  }

  return (
    <>
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
      <Card className="border-border/60">
        <CardHeader>
          <CardTitle>Student</CardTitle>
          <CardDescription>Type the student name, roll, or admission number. Matches appear only after you search.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => {
                const next = event.target.value
                setSearch(next)
                if (selectedStudentFee) {
                  setSelectedStudentFee(null)
                  setTermId("")
                  setValue("studentFeeId", "")
                  setValue("termId", undefined)
                  setValue("amountPaid", undefined as unknown as number)
                }
              }}
              placeholder="Enter student name, roll, or admission no."
              className="h-11 pl-9"
              autoFocus={!studentFeeId}
            />
          </div>

          {selectedStudentFee ? (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <div className="min-w-0">
                <p className="font-semibold">{studentName(selectedStudentFee)}</p>
                <p className="text-sm text-muted-foreground">{studentMeta(selectedStudentFee) || "No roll"}</p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={clearStudent}>
                Change
              </Button>
            </div>
          ) : !canSearch ? (
            <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-border/70 px-4 text-center text-sm text-muted-foreground">
              Start typing at least 2 characters to find the student.
            </div>
          ) : listLoading ? (
            <div className="flex h-28 items-center justify-center rounded-xl border border-border/60 text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Searching…
            </div>
          ) : filteredFees.length === 0 ? (
            <div className="flex h-28 items-center justify-center rounded-xl border border-border/60 px-4 text-center text-sm text-muted-foreground">
              No student matches “{query}”.
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto rounded-xl border border-border/60">
              {filteredFees.map((fee) => (
                <button
                  key={fee.id}
                  type="button"
                  onClick={() => applyStudentFee(fee)}
                  className="flex w-full items-center justify-between gap-3 border-b border-border/50 px-4 py-3 text-left last:border-b-0 hover:bg-muted/50"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{studentName(fee)}</p>
                    <p className="truncate text-xs text-muted-foreground">{studentMeta(fee) || "No roll"}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">
                      ₹{(fee.balance || 0).toLocaleString("en-IN")}
                    </p>
                    <p className="text-[11px] text-muted-foreground">due</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="space-y-6">
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle>Fee summary</CardTitle>
            <CardDescription>
              {selectedStudentFee ? studentName(selectedStudentFee) : "Select a student to see the balance"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {selectedStudentFee ? (
              <div className="space-y-4">
                <p className="text-xs text-muted-foreground">{studentMeta(selectedStudentFee)}</p>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full rounded-full", paymentProgress === 100 ? "bg-emerald-500" : "bg-primary")}
                    style={{ width: `${Math.min(100, paymentProgress)}%` }}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-lg bg-muted/50 p-3 text-center">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Total</p>
                    <p className="text-sm font-bold">₹{selectedStudentFee.totalNegotiatedFee.toLocaleString("en-IN")}</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3 text-center">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Paid</p>
                    <p className="text-sm font-bold text-emerald-600">
                      ₹{selectedStudentFee.totalPaid.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="rounded-lg bg-amber-50 p-3 text-center dark:bg-amber-950/30">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Balance</p>
                    <p className="text-sm font-bold text-amber-700 dark:text-amber-400">
                      ₹{selectedStudentFee.balance.toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">No student selected yet.</p>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader>
            <CardTitle>Payment</CardTitle>
            <CardDescription>Enter the amount collected at the counter.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label>
                Fee term <span className="text-destructive">*</span>
              </Label>
              <Select
                value={termId}
                onValueChange={(value) => {
                  setTermId(value)
                  setValue("termId", value)
                }}
                disabled={!selectedStudentFee}
              >
                <SelectTrigger className="h-11">
                  <SelectValue placeholder={selectedStudentFee ? "Select fee term" : "Select a student first"} />
                </SelectTrigger>
                <SelectContent>
                  {(selectedStudentFee?.terms || []).map((term) => (
                    <SelectItem key={term.id} value={term.id}>
                      {term.name} · ₹{term.amount.toLocaleString("en-IN")} · due{" "}
                      {format(new Date(term.dueDate), "d MMM yyyy")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="amountPaid">
                Amount <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <IndianRupee className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="amountPaid"
                  type="number"
                  placeholder="0"
                  min={0.01}
                  step="0.01"
                  max={selectedStudentFee?.balance}
                  className="h-11 pl-9 text-lg font-semibold"
                  disabled={!selectedStudentFee}
                  {...register("amountPaid", {
                    valueAsNumber: true,
                    required: "Amount is required",
                    min: { value: 0.01, message: "Amount must be greater than 0" },
                    validate: (value) =>
                      !selectedStudentFee ||
                      value <= selectedStudentFee.balance ||
                      `Cannot exceed outstanding ₹${selectedStudentFee.balance.toLocaleString("en-IN")}`,
                  })}
                />
              </div>
              {errors.amountPaid && (
                <p className="flex items-center gap-1 text-xs text-destructive">
                  <AlertCircle className="h-3 w-3" />
                  {errors.amountPaid.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>
                Method <span className="text-destructive">*</span>
              </Label>
              <div className="grid grid-cols-3 gap-2">
                {paymentMethods.map((method) => {
                  const Icon = method.icon
                  const selected = paymentMethod === method.value
                  return (
                    <button
                      key={method.value}
                      type="button"
                      onClick={() => {
                        setPaymentMethod(method.value)
                        setValue("paymentMethod", method.value)
                      }}
                      className={cn(
                        "flex flex-col items-center gap-1 rounded-lg border px-2 py-3 text-xs font-medium transition-colors",
                        selected ? method.ring : "border-border/60 hover:bg-muted/40",
                      )}
                    >
                      <Icon className={cn("h-4 w-4", method.color)} />
                      {method.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="paymentDate">
                  Date <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="paymentDate"
                  type="date"
                  className="h-11"
                  {...register("paymentDate", { required: "Payment date is required" })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="transactionId">Transaction ID</Label>
                <Input id="transactionId" placeholder="Optional" className="h-11" {...register("transactionId")} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="remarks">Remarks</Label>
              <Input id="remarks" placeholder="Optional notes" className="h-11" {...register("remarks")} />
            </div>

            <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">
                <CheckCircle2 className="mr-1 inline h-3 w-3 text-emerald-500" />
                Required fields are marked *
              </p>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => router.push("/fee-payments")}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createPayment.isPending || !selectedStudentFee || !termId || !paymentMethod}
                  className="min-w-[160px]"
                >
                  {createPayment.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    <>
                      <IndianRupee className="mr-2 h-4 w-4" />
                      Record payment
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </form>

    <ViewPaymentDialog
      open={receiptOpen}
      onOpenChange={setReceiptOpen}
      payment={recordedPayment}
      variant="success"
      onDone={goToPaymentsList}
    />
    </>
  )
}
