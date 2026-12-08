"use client"

import { useMemo, useState } from "react"
import { motion } from "framer-motion"
import { IndianRupee, Plus, Eye, Trash2, CreditCard, Banknote, Building2, Globe, Smartphone, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DatePickerInput } from "@/components/ui/date-picker"
import { usePayments, useDeletePayment } from "@/hooks/use-fees"
import { DynamicDataTable, type CellRendererProps } from "@/components/shared/dynamic-data-table"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { PageHeader } from "@/components/shared/page-header"
import { ViewPaymentDialog } from "@/components/fees/view-payment-dialog"
import Link from "next/link"
import { format } from "date-fns"
import { MoreVertical } from "lucide-react"
import { toast } from "@/components/ui/sonner"
import { Can } from "@/components/shared/can"
import type { FeePayment } from "@/lib/api/fees"

const paymentMethodIcons: Record<string, React.ReactNode> = {
  cash: <Banknote className="h-3.5 w-3.5" />,
  upi: <Smartphone className="h-3.5 w-3.5" />,
  bank_transfer: <Building2 className="h-3.5 w-3.5" />,
  cheque: <CreditCard className="h-3.5 w-3.5" />,
  online: <Globe className="h-3.5 w-3.5" />,
  card: <Smartphone className="h-3.5 w-3.5" />,
}

const paymentMethodColors: Record<string, string> = {
  cash: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  upi: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400",
  bank_transfer: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  cheque: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  online: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400",
  card: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
}

const paymentModeOptions = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank" },
  { value: "cheque", label: "Cheque" },
  { value: "card", label: "Card" },
  { value: "online", label: "Online" },
]

export default function FeePaymentsPage() {
  return <FeePaymentsContent />
}

function FeePaymentsContent() {
  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [selectedPayment, setSelectedPayment] = useState<FeePayment | null>(null)
  const [filterValues, setFilterValues] = useState<{
    courseId?: string
    gradeId?: string
    sectionId?: string
  }>({})
  const [paymentMethod, setPaymentMethod] = useState("all")
  const [fromDate, setFromDate] = useState<Date | undefined>()
  const [toDate, setToDate] = useState<Date | undefined>()

  const filters = useMemo(() => {
    const next: Record<string, string> = {}
    if (filterValues.courseId) next.courseId = filterValues.courseId
    if (filterValues.gradeId) next.gradeId = filterValues.gradeId
    if (filterValues.sectionId) next.sectionId = filterValues.sectionId
    if (paymentMethod !== "all") next.paymentMethod = paymentMethod
    if (fromDate) next.from = format(fromDate, "yyyy-MM-dd")
    if (toDate) next.to = format(toDate, "yyyy-MM-dd")
    return next
  }, [filterValues, paymentMethod, fromDate, toDate])

  const hasActiveFilters = Boolean(
    filterValues.courseId ||
      filterValues.gradeId ||
      filterValues.sectionId ||
      paymentMethod !== "all" ||
      fromDate ||
      toDate,
  )
  const { data: paymentsData, isLoading } = usePayments(hasActiveFilters ? filters : undefined)
  const deletePayment = useDeletePayment()
  const payments: FeePayment[] = paymentsData || []

  const totalCollected = payments
    .filter((p) => p.status === "paid" || p.status === "partial")
    .reduce((sum, p) => sum + (p.amountPaid || 0), 0)

  const handleDelete = async (payment: FeePayment) => {
    if (!window.confirm("Delete this payment? The matching ledger credit will be voided.")) return
    try {
      await deletePayment.mutateAsync(payment.id)
    } catch {
      // toast from hook
    }
  }

  const handleBulkDelete = async (selectedRows: FeePayment[]) => {
    if (!window.confirm(`Delete ${selectedRows.length} payment(s)? Matching ledger credits will be voided.`)) return
    try {
      await Promise.all(selectedRows.map((row) => deletePayment.mutateAsync(row.id)))
      toast.success(`Successfully deleted ${selectedRows.length} payment(s)`)
    } catch {
      toast.error("Failed to delete some payments")
    }
  }

  const defaultColumns = [
    { field: "student", headerName: "Student" },
    { field: "amountPaid", headerName: "Amount" },
    { field: "paymentMethod", headerName: "Method" },
    { field: "paymentDate", headerName: "Date" },
    { field: "status", headerName: "Status" },
    { field: "receiptNumber", headerName: "Receipt" },
    { field: "transactionId", headerName: "Transaction ID" },
  ]

  return (
    <>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader title="Collect Fees" description="Record a payment when a parent pays at the counter. Search existing receipts below.">
          <Can permission="fee-payments:collect">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" asChild>
                <Link href="/fee-payments/import">
                  <Upload className="mr-2 h-4 w-4" />
                  Import payments
                </Link>
              </Button>
              <Button asChild>
                <Link href="/fee-payments/new">
                  <Plus className="mr-2 h-4 w-4" />
                  Record Payment
                </Link>
              </Button>
            </div>
          </Can>
        </PageHeader>

        <Card className="border-border/60">
          <CardContent className="space-y-3 pt-6">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold">Filter payments</h3>
              <p className="text-sm text-muted-foreground">
                Narrow receipts by course, grade, section, payment mode, and date. Leave empty to see all payments.
              </p>
            </div>
            <HierarchicalFilter
              filters={["courses", "grades", "sections"]}
              values={filterValues}
              onChange={setFilterValues}
              labels={{
                courseId: "Course",
                gradeId: "Grade",
                sectionId: "Section",
              }}
              compact
              autoSelectFirst={false}
              allowAll
            />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="paymentMethod">Payment mode</Label>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger id="paymentMethod" className="w-full min-w-0">
                    <SelectValue placeholder="All modes" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All modes</SelectItem>
                    {paymentModeOptions.map((method) => (
                      <SelectItem key={method.value} value={method.value}>
                        {method.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="min-w-0 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label>From date</Label>
                  {fromDate && (
                    <button
                      type="button"
                      className="text-xs text-muted-foreground hover:text-foreground"
                      onClick={() => setFromDate(undefined)}
                    >
                      Clear
                    </button>
                  )}
                </div>
                <DatePickerInput
                  value={fromDate}
                  onChange={(date) => setFromDate(date || undefined)}
                  placeholder="All dates"
                  maxDate={toDate}
                />
              </div>
              <div className="min-w-0 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label>To date</Label>
                  {toDate && (
                    <button
                      type="button"
                      className="text-xs text-muted-foreground hover:text-foreground"
                      onClick={() => setToDate(undefined)}
                    >
                      Clear
                    </button>
                  )}
                </div>
                <DatePickerInput
                  value={toDate}
                  onChange={(date) => setToDate(date || undefined)}
                  placeholder="All dates"
                  minDate={fromDate}
                />
              </div>
            </div>
            {hasActiveFilters && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setFilterValues({})
                  setPaymentMethod("all")
                  setFromDate(undefined)
                  setToDate(undefined)
                }}
              >
                Reset filters
              </Button>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="border-l-4 border-l-emerald-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Collected</CardTitle>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-900/30">
                <IndianRupee className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                ₹{totalCollected.toLocaleString()}
              </div>
            </CardContent>
          </Card>
          <Card className="border-l-4 border-l-blue-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Payments</CardTitle>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/30">
                <CreditCard className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{payments.length}</div>
            </CardContent>
          </Card>
          <Card className="border-l-4 border-l-amber-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending</CardTitle>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/30">
                <IndianRupee className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                {payments.filter((p) => p.status === "pending").length}
              </div>
            </CardContent>
          </Card>
        </div>

        <DynamicDataTable
          data={payments}
          apiColumns={defaultColumns}
          isLoading={isLoading}
          onBulkDelete={handleBulkDelete}
          idField="id"
          searchPlaceholder="Search students, sections, receipts..."
          renderCell={({ row, field }: CellRendererProps<FeePayment>) => {
            if (field === "student") return <div><p className="text-sm font-medium">{row.studentFee?.enrollment?.student?.firstName} {row.studentFee?.enrollment?.student?.lastName}</p></div>
            if (field === "amountPaid") return <span className="text-sm font-semibold">₹{row.amountPaid?.toLocaleString()}</span>
            if (field === "paymentMethod") return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${paymentMethodColors[row.paymentMethod] || "bg-gray-100"}`}>{paymentMethodIcons[row.paymentMethod]}{row.paymentMethod?.replace("_", " ")}</span>
            if (field === "paymentDate") return <span className="text-sm text-muted-foreground">{row.paymentDate ? format(new Date(row.paymentDate), "MMM d, yyyy") : "—"}</span>
            if (field === "status") { const s: Record<string, string> = { paid: "bg-emerald-100 text-emerald-700", partial: "bg-amber-100 text-amber-700", pending: "bg-gray-100 text-gray-600" }; return <Badge variant="outline" className={s[row.status] || ""}>{row.status}</Badge> }
            if (field === "receiptNumber") return <span className="text-sm font-mono">{row.receiptNumber || "—"}</span>
            if (field === "transactionId") return <span className="text-sm font-mono">{row.transactionId || "—"}</span>
            return undefined
          }}
          renderActions={(row: FeePayment) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="ghost" size="sm"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => { setSelectedPayment(row); setViewDialogOpen(true) }}>
                  <Eye className="mr-2 h-4 w-4" />Receipt
                </DropdownMenuItem>
                <Can permission="fee-payments:collect">
                  <DropdownMenuItem onClick={() => handleDelete(row)} className="text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" />Delete
                  </DropdownMenuItem>
                </Can>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />
      </motion.div>
      <ViewPaymentDialog open={viewDialogOpen} onOpenChange={setViewDialogOpen} payment={selectedPayment} />
    </>
  )
}