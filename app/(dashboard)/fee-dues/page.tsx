"use client"

import { useMemo, useState } from "react"
import { motion } from "framer-motion"
import { format } from "date-fns"
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  MessageSquare,
  Search,
  Users,
} from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { ViewStudentFeeDialog } from "@/components/fees/view-student-fee-dialog"
import { useRouter } from "next/navigation"
import { Can } from "@/components/shared/can"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAcademicYears } from "@/hooks/use-academic-years"
import { useSendDueIntimation, useSendDueIntimations, useStudentFees } from "@/hooks/use-fees"
import { cn } from "@/lib/utils"
import type { StudentFee } from "@/lib/api/fees"

function money(n: number) {
  return n.toLocaleString("en-IN", { maximumFractionDigits: 0 })
}

function studentName(row: StudentFee) {
  const student = row.enrollment?.student
  if (!student) return "—"
  return `${student.firstName || ""} ${student.lastName || ""}`.trim() || "—"
}

function StatusBadge({ status }: { status?: StudentFee["collectionStatus"] }) {
  if (status === "paid") {
    return (
      <Badge className="border-transparent bg-emerald-100 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300">
        Paid
      </Badge>
    )
  }
  if (status === "overdue") {
    return (
      <Badge className="border-transparent bg-red-100 text-red-800 hover:bg-red-100 dark:bg-red-950/40 dark:text-red-300">
        Overdue
      </Badge>
    )
  }
  return (
    <Badge className="border-transparent bg-amber-100 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300">
      Due
    </Badge>
  )
}

export default function FeeDuesPage() {
  const router = useRouter()
  const [filterValues, setFilterValues] = useState<{
    courseId?: string
    gradeId?: string
    sectionId?: string
  }>({})
  const [academicYearId, setAcademicYearId] = useState("all")
  const [status, setStatus] = useState("all")
  const [search, setSearch] = useState("")
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [viewOpen, setViewOpen] = useState(false)
  const [selectedFee, setSelectedFee] = useState<StudentFee | null>(null)
  const [sendingId, setSendingId] = useState<string | null>(null)

  const params = useMemo(() => {
    const next: Record<string, string> = {}
    if (filterValues.courseId) next.courseId = filterValues.courseId
    if (filterValues.gradeId) next.gradeId = filterValues.gradeId
    if (filterValues.sectionId) next.sectionId = filterValues.sectionId
    if (academicYearId !== "all") next.academicYearId = academicYearId
    if (status !== "all") next.status = status
    return next
  }, [filterValues, academicYearId, status])

  const { data, isLoading } = useStudentFees(params)
  const { data: yearsRes } = useAcademicYears()
  const sendOne = useSendDueIntimation()
  const sendMany = useSendDueIntimations()
  const years = yearsRes?.data?.rows || []

  const rows = useMemo(() => {
    const list = data || []
    const q = search.trim().toLowerCase()
    if (!q) return list
    return list.filter((row) => {
      const name = studentName(row).toLowerCase()
      const roll = String(row.enrollment?.rollNumber || "").toLowerCase()
      const admission = String(row.enrollment?.student?.admissionNumber || "").toLowerCase()
      return name.includes(q) || roll.includes(q) || admission.includes(q)
    })
  }, [data, search])

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, row) => {
        acc.actual += row.totalActualFee || 0
        acc.paid += row.totalPaid || 0
        acc.balance += Math.max(0, row.balance || 0)
        if (row.collectionStatus === "overdue") acc.overdue += 1
        if (row.collectionStatus === "due") acc.due += 1
        if (row.collectionStatus === "paid") acc.paidCount += 1
        return acc
      },
      { actual: 0, paid: 0, balance: 0, overdue: 0, due: 0, paidCount: 0 },
    )
  }, [rows])

  const outstandingIds = rows.filter((row) => row.collectionStatus !== "paid").map((row) => row.id)
  const selectedOutstanding = outstandingIds.filter((id) => selectedIds.has(id))
  const allOutstandingSelected = outstandingIds.length > 0 && selectedOutstanding.length === outstandingIds.length

  const toggleAll = () => {
    setSelectedIds((prev) => {
      if (allOutstandingSelected) {
        const next = new Set(prev)
        outstandingIds.forEach((id) => next.delete(id))
        return next
      }
      return new Set([...prev, ...outstandingIds])
    })
  }

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleSend = async (row: StudentFee) => {
    setSendingId(row.id)
    try {
      await sendOne.mutateAsync(row.id)
    } finally {
      setSendingId(null)
    }
  }

  const handleBulkSend = async () => {
    if (!selectedOutstanding.length) return
    await sendMany.mutateAsync(selectedOutstanding)
    setSelectedIds(new Set())
  }

  return (
    <>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Student fee dues"
          description="Find the student, then Collect payment when a parent pays at the counter. Overdue rows are marked in red."
        />

        <Card className="border-border/60">
          <CardContent className="space-y-4 pt-6">
            <HierarchicalFilter
              filters={["courses", "grades", "sections"]}
              values={filterValues}
              onChange={(values) => {
                setFilterValues(values)
                setSelectedIds(new Set())
              }}
              labels={{ courseId: "Course", gradeId: "Grade", sectionId: "Section" }}
              compact
              autoSelectFirst={false}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={academicYearId}
                onValueChange={(value) => {
                  setAcademicYearId(value)
                  setSelectedIds(new Set())
                }}
              >
                <SelectTrigger className="h-9 w-[180px]">
                  <SelectValue placeholder="Academic year" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All years</SelectItem>
                  {years.map((year) => (
                    <SelectItem key={year.id} value={year.id}>
                      {year.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={status}
                onValueChange={(value) => {
                  setStatus(value)
                  setSelectedIds(new Set())
                }}
              >
                <SelectTrigger className="h-9 w-[150px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="overdue">Overdue</SelectItem>
                  <SelectItem value="due">Due</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                </SelectContent>
              </Select>
              <div className="relative min-w-[200px] flex-1">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search student, roll, admission no."
                  className="h-9 pl-8"
                />
              </div>
              <Button variant="outline" size="sm" onClick={() => {
                setFilterValues({})
                setAcademicYearId("all")
                setStatus("all")
                setSearch("")
                setSelectedIds(new Set())
              }}>
                Reset
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard icon={Users} label="Students" value={String(rows.length)} />
          <SummaryCard icon={AlertCircle} label="Overdue" value={String(totals.overdue)} tone="red" />
          <SummaryCard icon={CheckCircle2} label="Collected" value={`₹${money(totals.paid)}`} tone="green" />
          <SummaryCard icon={Clock} label="Outstanding" value={`₹${money(totals.balance)}`} tone="amber" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            {totals.overdue} overdue · {totals.due} due · {totals.paidCount} paid
          </p>
          <Can permission="student-fees:write">
            <Button
              size="sm"
              variant="outline"
              disabled={!selectedOutstanding.length || sendMany.isPending}
              onClick={handleBulkSend}
            >
              {sendMany.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MessageSquare className="mr-2 h-4 w-4" />}
              Notify selected ({selectedOutstanding.length})
            </Button>
          </Can>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border/60 bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30 hover:bg-muted/30">
                <TableHead className="w-10">
                  <Checkbox
                    checked={allOutstandingSelected}
                    onCheckedChange={toggleAll}
                    aria-label="Select students with dues"
                    disabled={!outstandingIds.length}
                  />
                </TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Section</TableHead>
                <TableHead className="text-right">Actual fee</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead>Due date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={9} className="h-32 text-center text-muted-foreground">
                    <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                    Loading student fees…
                  </TableCell>
                </TableRow>
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="h-32 text-center text-sm text-muted-foreground">
                    No student fee records match these filters.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => {
                  const overdue = row.collectionStatus === "overdue"
                  const paid = row.collectionStatus === "paid"
                  return (
                    <TableRow
                      key={row.id}
                      className={cn(
                        overdue && "bg-red-50/80 hover:bg-red-50 dark:bg-red-950/25 dark:hover:bg-red-950/35",
                      )}
                    >
                      <TableCell>
                        <Checkbox
                          checked={selectedIds.has(row.id)}
                          onCheckedChange={() => toggleOne(row.id)}
                          disabled={paid}
                          aria-label={`Select ${studentName(row)}`}
                        />
                      </TableCell>
                      <TableCell>
                        <button
                          type="button"
                          className="text-left"
                          onClick={() => {
                            setSelectedFee(row)
                            setViewOpen(true)
                          }}
                        >
                          <p className={cn("font-medium", overdue && "text-red-700 dark:text-red-400")}>
                            {studentName(row)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {row.enrollment?.rollNumber ? `Roll ${row.enrollment.rollNumber}` : "No roll"}
                            {row.enrollment?.academicYear?.name ? ` · ${row.enrollment.academicYear.name}` : ""}
                          </p>
                        </button>
                      </TableCell>
                      <TableCell className="text-sm">
                        {row.enrollment?.section?.grade?.gradeName
                          ? `${row.enrollment.section.grade.gradeName} · `
                          : ""}
                        {row.enrollment?.section?.sectionName || "—"}
                      </TableCell>
                      <TableCell className="text-right text-sm font-medium">₹{money(row.totalActualFee)}</TableCell>
                      <TableCell className="text-right text-sm font-medium text-emerald-600">
                        ₹{money(row.totalPaid)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "text-right text-sm font-semibold",
                          paid ? "text-emerald-600" : overdue ? "text-red-700 dark:text-red-400" : "text-amber-700",
                        )}
                      >
                        ₹{money(row.balance)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "text-sm",
                          overdue && "font-medium text-red-700 dark:text-red-400",
                        )}
                      >
                        {row.dueDate ? format(new Date(row.dueDate), "d MMM yyyy") : "—"}
                        {row.overdueTerm?.name ? (
                          <span className="block text-xs font-normal text-muted-foreground">{row.overdueTerm.name}</span>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={row.collectionStatus} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {!paid && !row.isSectionDefault && (
                            <Can permission="fee-payments:collect">
                              <Button
                                size="sm"
                                onClick={() => router.push(`/fee-payments/new?studentFeeId=${row.id}`)}
                              >
                                <IndianRupee className="mr-1 h-3.5 w-3.5" />
                                Collect
                              </Button>
                            </Can>
                          )}
                          <Can permission="student-fees:write">
                            <Button
                              size="sm"
                              variant={overdue ? "destructive" : "outline"}
                              disabled={paid || sendingId === row.id || sendOne.isPending}
                              onClick={() => handleSend(row)}
                            >
                              {sendingId === row.id ? (
                                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <MessageSquare className="mr-1 h-3.5 w-3.5" />
                              )}
                              Notify
                            </Button>
                          </Can>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </motion.div>

      <ViewStudentFeeDialog
        open={viewOpen}
        onOpenChange={setViewOpen}
        studentFee={selectedFee}
        onCollect={() => {
          if (!selectedFee?.id) return
          setViewOpen(false)
          router.push(`/fee-payments/new?studentFeeId=${selectedFee.id}`)
        }}
      />
    </>
  )
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Users
  label: string
  value: string
  tone?: "red" | "green" | "amber"
}) {
  const tones = {
    red: "text-red-700 dark:text-red-400",
    green: "text-emerald-700 dark:text-emerald-400",
    amber: "text-amber-700 dark:text-amber-400",
  }
  return (
    <Card>
      <CardContent className="flex items-center gap-3 pt-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted">
          <Icon className={cn("h-5 w-5", tone ? tones[tone] : "text-muted-foreground")} />
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className={cn("text-lg font-semibold", tone && tones[tone])}>{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}
