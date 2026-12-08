"use client"

import { useMemo, useState, type ReactNode } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { format } from "date-fns"
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { PageHeader } from "@/components/shared/page-header"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DateRangePicker } from "@/components/ui/date-picker"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAcademicYears } from "@/hooks/use-academic-years"
import { useFeeInsights } from "@/hooks/use-fees"
import type { FeeInsights } from "@/lib/api/fees"
import { cn } from "@/lib/utils"

const PRESETS = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "year", label: "This academic year" },
] as const

const MODE_STYLE: Record<string, { label: string; bar: string }> = {
  cash: { label: "Cash", bar: "bg-emerald-500" },
  upi: { label: "UPI", bar: "bg-violet-500" },
  bank_transfer: { label: "Bank transfer", bar: "bg-blue-500" },
  card: { label: "Card", bar: "bg-orange-500" },
  cheque: { label: "Cheque", bar: "bg-purple-500" },
  online: { label: "Online", bar: "bg-cyan-500" },
  other: { label: "Other", bar: "bg-slate-500" },
}

function modeLabel(method: string) {
  return MODE_STYLE[method]?.label || method.replaceAll("_", " ")
}

function money(n: number) {
  return n.toLocaleString("en-IN", { maximumFractionDigits: 0 })
}

function Change({ value }: { value?: number }) {
  if (value == null || Number.isNaN(value)) return null
  const up = value >= 0
  const Icon = up ? TrendingUp : TrendingDown
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs", up ? "text-emerald-600" : "text-red-600")}>
      <Icon className="h-3 w-3" />
      {up ? "+" : ""}
      {value.toFixed(0)}% vs last period
    </span>
  )
}

function StatusBadge({ status }: { status?: string }) {
  if (status === "paid") {
    return <Badge className="border-transparent bg-emerald-100 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300">Paid</Badge>
  }
  if (status === "overdue") {
    return <Badge className="border-transparent bg-red-100 text-red-800 hover:bg-red-100 dark:bg-red-950/40 dark:text-red-300">Overdue</Badge>
  }
  return <Badge className="border-transparent bg-amber-100 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300">Due</Badge>
}

export default function FeeInsightsPage() {
  const [preset, setPreset] = useState("month")
  const [fromDate, setFromDate] = useState<Date | null>(null)
  const [toDate, setToDate] = useState<Date | null>(null)
  const [academicYearId, setAcademicYearId] = useState("all")
  const [filterValues, setFilterValues] = useState<{
    courseId?: string
    gradeId?: string
    sectionId?: string
  }>({})

  const customRange = Boolean(fromDate && toDate)

  const params = useMemo(() => {
    const next: Record<string, string> = {}
    if (fromDate && toDate) {
      const start = fromDate <= toDate ? fromDate : toDate
      const end = fromDate <= toDate ? toDate : fromDate
      next.from = format(start, "yyyy-MM-dd")
      next.to = format(end, "yyyy-MM-dd")
    } else {
      next.preset = preset
    }
    if (academicYearId !== "all") next.academicYearId = academicYearId
    if (filterValues.courseId) next.courseId = filterValues.courseId
    if (filterValues.gradeId) next.gradeId = filterValues.gradeId
    if (filterValues.sectionId) next.sectionId = filterValues.sectionId
    return next
  }, [preset, fromDate, toDate, academicYearId, filterValues])

  const { data, isLoading, isError } = useFeeInsights(params)
  const { data: yearsRes } = useAcademicYears()
  const years = yearsRes?.data?.rows || []
  const activeYear = years.find((year) => year.status === "active") || years[0]

  const selectPreset = (id: string) => {
    setFromDate(null)
    setToDate(null)
    setPreset(id)
    if (id === "year" && activeYear && academicYearId === "all") {
      setAcademicYearId(activeYear.id)
    }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <PageHeader
        title="Fee insights"
        description="Expected fees, collections, overdue balances, and follow-up — school fees only."
      />

      <Card className="border-border/60">
        <CardContent className="space-y-3 pt-6">
          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((item) => (
              <Button
                key={item.id}
                size="sm"
                variant={!customRange && preset === item.id ? "default" : "outline"}
                onClick={() => selectPreset(item.id)}
              >
                {item.label}
              </Button>
            ))}
            <DateRangePicker
              startDate={fromDate}
              endDate={toDate}
              onChange={([start, end]) => {
                setFromDate(start)
                setToDate(end)
              }}
              placeholder="From – to"
              className="w-full min-w-[240px] max-w-[300px]"
              buttonClassName={cn("h-8 whitespace-nowrap px-3", customRange && "border-primary")}
            />
            {(fromDate || toDate) && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setFromDate(null)
                  setToDate(null)
                }}
              >
                Clear dates
              </Button>
            )}
            <Select value={academicYearId} onValueChange={setAcademicYearId}>
              <SelectTrigger className="h-8 w-[180px]">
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
          </div>
          <HierarchicalFilter
            filters={["courses", "grades", "sections"]}
            values={filterValues}
            onChange={setFilterValues}
            labels={{ courseId: "Course", gradeId: "Grade", sectionId: "Section" }}
            compact
            autoSelectFirst={false}
            allowAll
          />
          {fromDate && !toDate && (
            <p className="text-xs text-muted-foreground">Select an end date to apply this range.</p>
          )}
        </CardContent>
      </Card>

      {isLoading && (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Loading fee insights…
        </div>
      )}

      {isError && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Could not load fee insights.
          </CardContent>
        </Card>
      )}

      {data && (
        <>
          <p className="text-xs text-muted-foreground">
            Collections {format(new Date(data.range.from), "d MMM yyyy")} – {format(new Date(data.range.to), "d MMM yyyy")}
            {data.range.preset === "custom" ? " · custom range" : ""}
            {data.range.academicYear?.name ? ` · ${data.range.academicYear.name}` : ""}
          </p>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Kpi title="Expected" value={`₹${money(data.kpis.expected)}`} hint={`${data.openWork.studentCount} students`} />
            <Kpi
              title="Collected this period"
              value={`₹${money(data.kpis.collected)}`}
              hint={<Change value={data.kpis.change.collected} />}
            />
            <Kpi title="Still owed" value={`₹${money(data.kpis.outstanding)}`} />
            <Kpi title="Overdue" value={`₹${money(data.kpis.overdueAmount)}`} />
            <Kpi title="Concessions given" value={`₹${money(data.kpis.concessions)}`} />
            <Kpi title="Collection rate" value={`${money(data.kpis.collectionRate)}%`} hint={`Lifetime collected ₹${money(data.kpis.collectedLifetime)}`} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Link href="/fee-dues">
              <WorkCard
                icon={AlertCircle}
                title="Overdue students"
                value={`${data.openWork.overdueCount} · ₹${money(data.openWork.overdueAmount)}`}
                tone="rose"
              />
            </Link>
            <WorkCard
              icon={Clock}
              title="Next term due"
              value={
                data.openWork.nextTerm
                  ? `${data.openWork.nextTerm.name} · ${format(new Date(data.openWork.nextTerm.dueDate), "d MMM")}`
                  : "None in 30 days"
              }
              tone="amber"
            />
            <Link href="/student-fees">
              <WorkCard
                icon={Users}
                title="On section default"
                value={`${data.openWork.defaultCount} of ${data.openWork.studentCount}`}
                tone="blue"
              />
            </Link>
            <WorkCard
              icon={CheckCircle2}
              title="Fully paid"
              value={String(data.openWork.paidCount)}
              tone="green"
            />
          </div>

          {data.openWork.sectionsMissingFee > 0 && (
            <p className="text-sm text-amber-700 dark:text-amber-400">
              {data.openWork.sectionsMissingFee} section{data.openWork.sectionsMissingFee === 1 ? "" : "s"} have students but no fee structure.{" "}
              <Link href="/section-fees" className="underline underline-offset-2">
                Open section fees
              </Link>
            </p>
          )}

          <div className="grid gap-4 xl:grid-cols-5">
            <Card className="xl:col-span-3">
              <CardHeader>
                <CardTitle className="text-base">Collections vs expected</CardTitle>
              </CardHeader>
              <CardContent className="h-[260px]">
                {data.trend.length === 0 ? (
                  <p className="py-16 text-center text-sm text-muted-foreground">No collections in this period.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.trend}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(value) => `₹${money(Number(value || 0))}`} />
                      <Area type="monotone" dataKey="expected" name="Expected due" stroke="#f59e0b" fill="#f59e0b33" />
                      <Area type="monotone" dataKey="collected" name="Collected" stroke="#10b981" fill="#10b98133" />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card className="xl:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">By term</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.terms.length === 0 && <p className="text-sm text-muted-foreground">No terms in this view.</p>}
                {data.terms.map((term) => (
                  <div key={term.id} className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{term.name}</span>
                    <span className="font-medium">
                      {term.percent}% · ₹{money(term.collected)}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <PaymentModeComparison rows={data.paymentMix} />

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Who owes the school</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/fee-dues">All dues</Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.owing.length === 0 && <p className="text-sm text-muted-foreground">No outstanding balances.</p>}
                {data.owing.map((row) => (
                  <Link
                    key={row.id}
                    href="/student-fees"
                    className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm hover:bg-accent"
                  >
                    <div>
                      <p className="font-medium">{row.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {row.rollNumber ? `Roll ${row.rollNumber}` : "No roll"}
                        {row.section ? ` · ${row.section}` : ""}
                        {row.isSectionDefault ? " · default" : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={row.status} />
                      <p className="font-semibold">₹{money(row.outstanding)}</p>
                    </div>
                  </Link>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">By class / fee head</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.bySection.map((row) => (
                  <div key={row.id} className="flex items-center justify-between text-sm">
                    <div>
                      <p className="font-medium">{row.name}</p>
                      <p className="text-xs text-muted-foreground">{row.students} students</p>
                    </div>
                    <p className="font-semibold">₹{money(row.outstanding)} owed</p>
                  </div>
                ))}
                {data.feeHeads.length > 0 && (
                  <div className="space-y-2 border-t pt-3">
                    {data.feeHeads.map((head) => (
                      <div key={head.id} className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">{head.name}</span>
                        <span className="font-medium">₹{money(head.expected)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Recent receipts</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/fee-payments">Payments</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.recentPayments.length === 0 && (
                <p className="text-sm text-muted-foreground">No receipts in this period.</p>
              )}
              {data.recentPayments.map((row) => (
                <div key={row.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                  <div>
                    <p className="font-medium">{row.party}</p>
                    <p className="text-xs capitalize text-muted-foreground">
                      {row.method.replaceAll("_", " ")}
                      {row.term ? ` · ${row.term}` : ""}
                      {row.date ? ` · ${format(new Date(row.date), "d MMM yyyy")}` : ""}
                    </p>
                  </div>
                  <p className="font-semibold text-emerald-600">₹{money(row.amount)}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </motion.div>
  )
}

function PaymentModeComparison({ rows }: { rows: FeeInsights["paymentMix"] }) {
  const collected = rows.some((row) => row.amount !== 0 || row.count !== 0 || row.refunded !== 0)
  const leader = rows.find((row) => row.amount > 0)
  const total = rows.reduce((sum, row) => sum + row.amount, 0)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Collected by payment mode</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!collected && <p className="text-sm text-muted-foreground">No payments in this period.</p>}
        {collected && leader && (
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{modeLabel(leader.method)}</span> collected the most · ₹
            {money(leader.amount)} · {share(leader.percent)}% of this period
          </p>
        )}
        {collected &&
          rows.map((row) => {
            const style = MODE_STYLE[row.method]
            return (
              <div key={row.method} className="space-y-1.5">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium">{modeLabel(row.method)}</span>
                  <span className={cn("font-semibold", row.amount < 0 && "text-red-600")}>₹{money(row.amount)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div
                    className={cn("h-full rounded-full", style?.bar || "bg-primary")}
                    style={{ width: `${Math.min(100, Math.max(0, row.percent))}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    {row.count} receipt{row.count === 1 ? "" : "s"} · {share(row.percent)}% of collections
                    {row.refunded > 0 ? ` · ₹${money(row.refunded)} refunded` : ""}
                  </span>
                  {row.previous !== 0 && <Change value={row.change} />}
                </div>
              </div>
            )
          })}
        {collected && (
          <div className="flex items-center justify-between border-t pt-3 text-sm">
            <span className="text-muted-foreground">Net collected</span>
            <span className="font-semibold">₹{money(total)}</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function share(n: number) {
  return n.toLocaleString("en-IN", { maximumFractionDigits: 1 })
}

function Kpi({ title, value, hint }: { title: string; value: string; hint?: ReactNode }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <p className="text-xs text-muted-foreground">{title}</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
        {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  )
}

function WorkCard({
  icon: Icon,
  title,
  value,
  tone,
}: {
  icon: typeof Users
  title: string
  value: string
  tone: "amber" | "rose" | "blue" | "green"
}) {
  const tones = {
    amber: "from-amber-500/15 to-orange-500/10 text-amber-700 dark:text-amber-400",
    rose: "from-rose-500/15 to-pink-500/10 text-rose-700 dark:text-rose-400",
    blue: "from-blue-500/15 to-sky-500/10 text-blue-700 dark:text-blue-400",
    green: "from-emerald-500/15 to-teal-500/10 text-emerald-700 dark:text-emerald-400",
  }
  return (
    <Card className="h-full transition-colors hover:bg-accent/40">
      <CardContent className="flex items-center gap-3 pt-5">
        <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br", tones[tone])}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{title}</p>
          <p className="text-sm font-semibold">{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}
