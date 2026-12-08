"use client"

import { useMemo, useState } from "react"
import {
  AlertTriangle,
  ArrowUpDown,
  BadgePercent,
  Building2,
  CalendarCheck2,
  CircleAlert,
  GraduationCap,
  IndianRupee,
  Users,
} from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { InsightBars, InsightLines, InsightPanel, type LineSeries } from "@/components/dashboard/insight-charts"
import { PulseCard } from "@/components/dashboard/pulse-card"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useMasterDashboard, useSwitchCampus } from "@/hooks/use-corporate-session"
import { useAuthStore } from "@/stores/auth-store"
import type { CorporateMasterCampus, CorporateMasterDashboard } from "@/lib/api/types"
import { cn } from "@/lib/utils"

type SortKey = "school" | "students" | "attendance" | "collected" | "outstanding" | "collection" | "leave" | "exam"

function formatInr(amount: number): string {
  const value = amount || 0
  const whole = Math.abs(value - Math.round(value)) < 0.001
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(value)
}

function formatPercent(value: number | null): string {
  if (value == null) return "—"
  return `${value}%`
}

function formatCapturedOn(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number)
  if (!year || !month || !day) return isoDate
  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function growthLabel(students: number | null): string {
  if (students == null) return "First snapshot"
  if (students === 0) return "No change since the last snapshot"
  const sign = students > 0 ? "+" : ""
  return `${sign}${students} since the last snapshot`
}

function examCell(campus: CorporateMasterCampus): { value: string; detail: string } {
  const exam = campus.latestExam
  if (!exam) return { value: "—", detail: "No released exam" }
  if (exam.passRate == null) return { value: exam.name, detail: "Results not entered" }
  const marks = exam.marksEntered === 1 ? "1 mark" : `${exam.marksEntered.toLocaleString("en-IN")} marks`
  return { value: formatPercent(exam.passRate), detail: `${exam.name} · ${marks}` }
}

function attendanceCell(campus: CorporateMasterCampus): { value: string; detail: string } {
  const attendance = campus.attendanceToday.students
  const staff = campus.attendanceToday.staff
  if (attendance.sessions === 0 || attendance.marked === 0) {
    return { value: "Not marked", detail: staff.percentage == null ? "No session today" : `Staff ${formatPercent(staff.percentage)}` }
  }
  const staffDetail = staff.percentage == null ? null : `Staff ${formatPercent(staff.percentage)}`
  return {
    value: formatPercent(attendance.percentage),
    detail: [`${attendance.present.toLocaleString("en-IN")} present`, staffDetail].filter(Boolean).join(" · "),
  }
}

function sortValue(campus: CorporateMasterCampus, key: SortKey): number | string | null {
  switch (key) {
    case "school":
      return campus.schoolName
    case "students":
      return campus.size.students
    case "attendance":
      return campus.attendanceToday.students.marked === 0 ? null : campus.attendanceToday.students.percentage
    case "collected":
      return campus.feesThisMonth.collected
    case "outstanding":
      return campus.fees.outstanding
    case "collection":
      return campus.fees.collectionRate
    case "leave":
      return campus.people.leavePending
    case "exam":
      return campus.latestExam?.passRate ?? null
    default:
      return null
  }
}

function compareCampuses(a: CorporateMasterCampus, b: CorporateMasterCampus, key: SortKey, dir: "asc" | "desc"): number {
  const left = sortValue(a, key)
  const right = sortValue(b, key)
  if (left == null && right == null) return a.schoolName.localeCompare(b.schoolName)
  if (left == null) return 1
  if (right == null) return -1
  const result = typeof left === "string" ? left.localeCompare(right as string) : left - (right as number)
  return dir === "asc" ? result : -result
}

const CAMPUS_LINE_COLORS = [
  "#0ea5e9",
  "#10b981",
  "#8b5cf6",
  "#f43f5e",
  "#f59e0b",
  "#6366f1",
  "#14b8a6",
  "#ec4899",
  "#84cc16",
  "#f97316",
  "#06b6d4",
  "#a855f7",
]

function campusLineName(campus: CorporateMasterCampus, campuses: CorporateMasterCampus[]) {
  const shared = campuses.filter((row) => row.schoolName === campus.schoolName).length > 1
  if (!shared) return campus.schoolName
  const place = campus.city || campus.domain
  return place ? `${campus.schoolName} (${place})` : campus.schoolName
}

function campusLines(
  campuses: CorporateMasterCampus[],
  pick: (campus: CorporateMasterCampus) => { name: string; value: number | null }[] | undefined,
): { series: LineSeries[]; data: Array<Record<string, string | number | null>> } {
  const ordered = [...campuses].sort(
    (a, b) => a.schoolName.localeCompare(b.schoolName) || a.tenantId.localeCompare(b.tenantId),
  )
  const months: string[] = []
  for (const campus of ordered) {
    for (const point of pick(campus) || []) {
      if (point?.name && !months.includes(point.name)) months.push(point.name)
    }
  }
  const series = ordered.map((campus, index) => ({
    key: campus.tenantId,
    name: campusLineName(campus, ordered),
    color: CAMPUS_LINE_COLORS[index % CAMPUS_LINE_COLORS.length],
  }))
  const data = months.map((name) => {
    const row: Record<string, string | number | null> = { name }
    for (const campus of ordered) {
      const point = (pick(campus) || []).find((item) => item.name === name)
      row[campus.tenantId] = point?.value ?? null
    }
    return row
  })
  return { series, data }
}

function seriesHas(
  chart: { series: LineSeries[]; data: Array<Record<string, string | number | null>> },
  include: (value: string | number | null | undefined) => boolean,
) {
  return chart.data.some((row) => chart.series.some((item) => include(row[item.key])))
}

function feeChart(history: { name: string; value: number }[]) {
  const peak = Math.max(0, ...history.map((row) => row.value))
  if (peak >= 100000) {
    return {
      data: history.map((row) => ({ name: row.name, value: Math.round((row.value / 100000) * 100) / 100 })),
      unit: " lakh",
      description: "Paid and partial collections · last six India months · ₹ lakh",
    }
  }
  return {
    data: history.map((row) => ({ name: row.name, value: row.value })),
    unit: "",
    description: "Paid and partial collections · last six India months",
  }
}

function SortHeader({
  label,
  sortKey,
  active,
  direction,
  onSort,
  align = "right",
}: {
  label: string
  sortKey: SortKey
  active: boolean
  direction: "asc" | "desc"
  onSort: (key: SortKey) => void
  align?: "left" | "right"
}) {
  return (
    <TableHead
      aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}
      className={align === "right" ? "text-right" : undefined}
    >
      <button
        type="button"
        className={cn(
          "inline-flex items-center gap-1 text-xs font-medium uppercase tracking-wide",
          align === "right" && "w-full justify-end",
        )}
        onClick={() => onSort(sortKey)}
      >
        {label}
        <ArrowUpDown className={cn("h-3 w-3", active ? "text-foreground" : "text-muted-foreground/60")} />
      </button>
    </TableHead>
  )
}

function BranchTable({
  campuses,
  currentTenantId,
  pending,
  onOpen,
}: {
  campuses: CorporateMasterCampus[]
  currentTenantId: string | null | undefined
  pending: boolean
  onOpen: (campus: CorporateMasterCampus) => void
}) {
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "outstanding", dir: "desc" })
  const rows = useMemo(
    () => [...campuses].sort((a, b) => compareCampuses(a, b, sort.key, sort.dir)),
    [campuses, sort],
  )

  function onSort(key: SortKey) {
    setSort((current) => {
      if (current.key === key) return { key, dir: current.dir === "asc" ? "desc" : "asc" }
      return { key, dir: key === "school" ? "asc" : "desc" }
    })
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <SortHeader label="School" sortKey="school" active={sort.key === "school"} direction={sort.dir} onSort={onSort} align="left" />
          <SortHeader label="Students" sortKey="students" active={sort.key === "students"} direction={sort.dir} onSort={onSort} />
          <SortHeader label="Today" sortKey="attendance" active={sort.key === "attendance"} direction={sort.dir} onSort={onSort} />
          <SortHeader label="Collected" sortKey="collected" active={sort.key === "collected"} direction={sort.dir} onSort={onSort} />
          <SortHeader label="Outstanding" sortKey="outstanding" active={sort.key === "outstanding"} direction={sort.dir} onSort={onSort} />
          <SortHeader label="Collection" sortKey="collection" active={sort.key === "collection"} direction={sort.dir} onSort={onSort} />
          <SortHeader label="Leave" sortKey="leave" active={sort.key === "leave"} direction={sort.dir} onSort={onSort} />
          <SortHeader label="Exam" sortKey="exam" active={sort.key === "exam"} direction={sort.dir} onSort={onSort} />
          <TableHead />
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((campus) => {
          const current = campus.tenantId === currentTenantId
          const exam = examCell(campus)
          const attendance = attendanceCell(campus)
          const place = [campus.city, campus.domain].filter(Boolean).join(" · ")
          return (
            <TableRow key={campus.tenantId} className={current ? "bg-muted/40" : undefined}>
              <TableCell className="max-w-56 whitespace-normal">
                <p className="font-medium text-foreground">{campus.schoolName}</p>
                <p className="text-xs text-muted-foreground">{place || "Linked school"}</p>
                <p className="text-xs text-muted-foreground">Ledger {formatInr(campus.account.balance)}</p>
              </TableCell>
              <TableCell className="whitespace-normal text-right">
                <p className="font-semibold tabular-nums">{campus.size.students.toLocaleString("en-IN")}</p>
                <p className="text-xs text-muted-foreground">{campus.size.staff.toLocaleString("en-IN")} staff</p>
                <p className="text-xs text-muted-foreground">{growthLabel(campus.growth.students)}</p>
                {campus.people.newStudents > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {campus.people.newStudents.toLocaleString("en-IN")} new this month
                  </p>
                ) : null}
              </TableCell>
              <TableCell className={cn("whitespace-normal text-right", (campus.flags.attendanceUnmarked || campus.flags.attendanceLow) && "text-rose-600 dark:text-rose-400")}>
                <p className="font-semibold tabular-nums">{attendance.value}</p>
                <p className="text-xs text-muted-foreground">{attendance.detail}</p>
              </TableCell>
              <TableCell className="whitespace-normal text-right">
                <p className="font-semibold tabular-nums">{formatInr(campus.feesThisMonth.collected)}</p>
                <p className="text-xs text-muted-foreground">
                  {campus.feesThisMonth.changePercent == null
                    ? "None last month"
                    : `${campus.feesThisMonth.changePercent > 0 ? "+" : ""}${campus.feesThisMonth.changePercent}% vs last month`}
                </p>
              </TableCell>
              <TableCell className="text-right">
                <p className="font-semibold tabular-nums">{formatInr(campus.fees.outstanding)}</p>
                <p className="text-xs text-muted-foreground">
                  {campus.fees.overdueCount > 0
                    ? `${formatInr(campus.fees.overdueAmount)} overdue`
                    : "Nothing past a due date"}
                </p>
              </TableCell>
              <TableCell className={cn("text-right", campus.flags.collectionLow && "text-rose-600 dark:text-rose-400")}>
                <p className="font-semibold tabular-nums">{formatPercent(campus.fees.collectionRate)}</p>
                <p className="text-xs text-muted-foreground">
                  {campus.fees.demand > 0 ? `${formatInr(campus.fees.demand)} demanded` : "No fee demand"}
                </p>
              </TableCell>
              <TableCell className={cn("text-right", campus.flags.leaveWaiting && "text-amber-600 dark:text-amber-400")}>
                <p className="font-semibold tabular-nums">{campus.people.leavePending.toLocaleString("en-IN")}</p>
                <p className="text-xs text-muted-foreground">pending</p>
              </TableCell>
              <TableCell className="text-right whitespace-normal">
                <p className="font-semibold">{exam.value}</p>
                <p className="text-xs text-muted-foreground">{exam.detail}</p>
              </TableCell>
              <TableCell className="text-right">
                <Button
                  type="button"
                  size="sm"
                  variant={current ? "secondary" : "outline"}
                  disabled={current || pending}
                  onClick={() => onOpen(campus)}
                >
                  {current ? "Current school" : "Open school"}
                </Button>
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

export function MasterDashboard() {
  const corporateAdminId = useAuthStore((state) => state.user?.corporateAdminId)
  const currentTenantId = useAuthStore((state) => state.user?.tenantId)
  const dashboard = useMasterDashboard()
  const switchCampus = useSwitchCampus()
  const data = dashboard.data

  if (!corporateAdminId) {
    return (
      <EmptyState
        icon={Building2}
        title="Master Dashboard"
        description="Sign in as a corporate admin on a linked school to see the group."
      />
    )
  }

  if (dashboard.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    )
  }

  if (dashboard.isError || !data) {
    return (
      <EmptyState
        icon={Building2}
        title="Could not load the master dashboard"
        description={dashboard.error instanceof Error ? dashboard.error.message : "Try again."}
        action={{ label: "Try again", onClick: () => void dashboard.refetch() }}
      />
    )
  }

  return <DashboardBody data={data} currentTenantId={currentTenantId} pending={switchCampus.isPending} onOpen={(campus) => switchCampus.mutate({ tenantId: campus.tenantId, schoolName: campus.schoolName })} />
}

function DashboardBody({
  data,
  currentTenantId,
  pending,
  onOpen,
}: {
  data: CorporateMasterDashboard
  currentTenantId: string | null | undefined
  pending: boolean
  onOpen: (campus: CorporateMasterCampus) => void
}) {
  const group = data.group
  const chart = feeChart(group.feeHistory)
  const strength = campusLines(data.campuses, (campus) => campus.strengthHistory)
  const performance = campusLines(data.campuses, (campus) => campus.performanceHistory)
  const attendanceDescription =
    group.attendance.percentage == null
      ? "No school has marked student attendance today"
      : group.attendance.unmarkedSchools > 0
        ? `${group.attendance.unmarkedSchools} ${group.attendance.unmarkedSchools === 1 ? "school has" : "schools have"} not marked`
        : `${group.attendance.present.toLocaleString("en-IN")} present of ${group.attendance.marked.toLocaleString("en-IN")}`

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Dashboard"
        description={`${data.corporateName} · ${formatCapturedOn(data.capturedOn)} · ${group.schools} ${group.schools === 1 ? "school" : "schools"} · ${group.students.toLocaleString("en-IN")} students. Money, strength, and exams are saved once each India day. Attendance is current.`}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <PulseCard
          title="Fees this month"
          value={formatInr(group.feesCollected)}
          description={`${group.paymentCount.toLocaleString("en-IN")} payments`}
          icon={IndianRupee}
          tone="amber"
          comparison={{
            value: group.feesChangePercent,
            unit: "%",
            label: "vs last month",
            description: "Paid and partial collections over the same days last month.",
          }}
        />
        <PulseCard
          title="Outstanding"
          value={formatInr(group.outstanding)}
          description={
            group.overdueCount > 0
              ? `${group.overdueCount.toLocaleString("en-IN")} ${group.overdueCount === 1 ? "student" : "students"} past a due date`
              : "Nothing past a due date"
          }
          icon={CircleAlert}
          tone="rose"
        />
        <PulseCard
          title="Collection"
          value={formatPercent(group.collectionRate)}
          description={group.demand > 0 ? `${formatInr(group.demand)} demanded this year` : "No fee demand for the active year"}
          icon={BadgePercent}
          tone="emerald"
        />
        <PulseCard
          title="In school today"
          value={formatPercent(group.attendance.percentage)}
          description={attendanceDescription}
          icon={CalendarCheck2}
          tone="cyan"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="order-2 lg:order-1">
          <InsightPanel title="Fee collection" description={chart.description} icon={IndianRupee}>
            {chart.data.some((row) => row.value > 0) ? (
              <InsightBars data={chart.data} unit={chart.unit} />
            ) : (
              <p className="flex h-64 items-center justify-center text-center text-sm text-muted-foreground">
                No fee collections in the last six months.
              </p>
            )}
          </InsightPanel>
        </div>
        <Card className="glass-glossy order-1 rounded-2xl lg:order-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              Needs attention
            </CardTitle>
            <CardDescription>Schools outside the usual range</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.attention.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Every linked school is inside the usual range.</p>
            ) : (
              data.attention.map((item) => {
                const current = item.tenantId === currentTenantId
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors hover:bg-muted/40 disabled:cursor-default disabled:hover:bg-transparent"
                    disabled={current || pending}
                    onClick={() => {
                      const campus = data.campuses.find((row) => row.tenantId === item.tenantId)
                      if (campus) onOpen(campus)
                    }}
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-foreground">{item.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{item.detail}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">{current ? "Current school" : "Open"}</span>
                  </button>
                )
              })
            )}
          </CardContent>
        </Card>
      </div>

      {data.campuses.length > 0 && <div className="grid gap-6 lg:grid-cols-2">
        <InsightPanel
          title="Strength"
          description="Active students · last six India months · one line per school. This month matches the table."
          icon={Users}
        >
          {seriesHas(strength, (value) => typeof value === "number" && value > 0) ? (
            <InsightLines data={strength.data} series={strength.series} decimals={false} domain={[0, "auto"]} />
          ) : (
            <p className="flex h-64 items-center justify-center text-center text-sm text-muted-foreground">
              No active students in the last six months.
            </p>
          )}
        </InsightPanel>
        <InsightPanel
          title="Performance"
          description="Exam pass rate · last six India months · one line per school. A blank month has no entered marks."
          icon={GraduationCap}
        >
          {seriesHas(performance, (value) => typeof value === "number") ? (
            <InsightLines data={performance.data} series={performance.series} unit="%" domain={[0, 100]} />
          ) : (
            <p className="flex h-64 items-center justify-center text-center text-sm text-muted-foreground">
              No released exam results in the last six months.
            </p>
          )}
        </InsightPanel>
      </div>}

      {data.campuses.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No schools linked"
          description="Company Ops links a school to this corporate before it appears here."
        />
      ) : (
        <Card className="glass-glossy rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Branches</CardTitle>
            <CardDescription>
              Ledger this month {formatInr(group.accountBalance)}. Highest outstanding is listed first.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BranchTable
              campuses={data.campuses}
              currentTenantId={currentTenantId}
              pending={pending}
              onOpen={onOpen}
            />
          </CardContent>
        </Card>
      )}

      <p className="text-xs leading-relaxed text-muted-foreground">
        Outstanding is this year&apos;s unpaid negotiated fee. A student is overdue when a term date has passed and a balance remains.
        Collection compares that demand with what is still unpaid. Fees this month are paid and partial collections, the same figure as the school dashboard, and refunds are not subtracted.
        Growth compares active students with the previous saved day. The ledger is other account credits minus debits this month.
        Strength for an earlier month counts students who are still active and had already joined, including someone deleted only after that month.
        Performance is the pass rate of released exams that ended in that month. An exam still running is counted in this month.
        Attendance is read when this page opens.
      </p>
    </div>
  )
}
