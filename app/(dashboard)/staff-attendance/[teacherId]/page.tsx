"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import { format } from "date-fns"
import {
  ArrowLeft,
  CalendarCheck,
  Clock3,
  Loader2,
  MapPin,
  Timer,
  TrendingDown,
  TrendingUp,
  UserRound,
} from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { staffAttendanceApi } from "@/lib/api/staff-attendance"
import { cn } from "@/lib/utils"

const statusStyles: Record<string, string> = {
  pending: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  checked_in: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  checked_out: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  absent: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
  on_leave: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
}

const heatmapColors: Record<string, string> = {
  checked_out: "bg-sky-500",
  checked_in: "bg-emerald-500",
  pending: "bg-slate-300 dark:bg-slate-600",
  absent: "bg-rose-500",
  on_leave: "bg-amber-400",
}

function statusLabel(status: string) {
  if (status === "checked_in") return "Checked in"
  if (status === "checked_out") return "Checked out"
  if (status === "pending") return "Not checked in"
  if (status === "on_leave") return "On leave"
  if (status === "absent") return "Absent"
  return status.replaceAll("_", " ")
}

function formatMinutes(min: number) {
  if (!min) return "0h"
  const h = Math.floor(min / 60)
  const m = min % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

function formatTime(dt: string | null | undefined) {
  if (!dt) return "—"
  return new Date(dt).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function isoDate(value: string) {
  return String(value).slice(0, 10)
}

export default function EmployeeAttendanceHistoryPage() {
  const params = useParams()
  const teacherId = params.teacherId as string
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())

  const { data, isLoading } = useQuery({
    queryKey: ["staff-attendance-employee", teacherId, month, year],
    queryFn: () => staffAttendanceApi.getEmployeeDetail(teacherId, month, year),
    enabled: !!teacherId,
  })

  const detail = data?.data
  const employee = detail?.employee
  const stats = detail?.stats
  const records = detail?.records || []

  const byDate = useMemo(() => {
    const map = new Map<string, string>()
    for (const record of records) map.set(isoDate(record.date), record.status)
    return map
  }, [records])

  const daysInMonth = new Date(year, month, 0).getDate()
  const firstDow = new Date(year, month - 1, 1).getDay()
  const cells: { day: number | null; status: string | null }[] = []
  for (let i = 0; i < firstDow; i += 1) cells.push({ day: null, status: null })
  for (let d = 1; d <= daysInMonth; d += 1) {
    const key = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`
    cells.push({ day: d, status: byDate.get(key) || null })
  }

  const trend =
    stats?.previousMonthPercent != null
      ? stats.attendancePercent - stats.previousMonthPercent
      : null

  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Faculty & Staff", href: "/teachers" },
          { label: "Employee Attendance", href: "/staff-attendance" },
          { label: employee?.fullName || "History" },
        ]}
      />
      <PageHeader
        title={employee?.fullName || "Employee attendance"}
        description="Monthly history, hours, and check-in insights"
      >
        <Button variant="outline" size="sm" asChild>
          <Link href="/staff-attendance">
            <ArrowLeft className="h-4 w-4" />
            Back to today
          </Link>
        </Button>
      </PageHeader>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 pt-6">
          <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <SelectItem key={m} value={String(m)}>
                  {format(new Date(2024, m - 1), "MMMM")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
            <SelectTrigger className="w-[100px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[2025, 2026, 2027, 2028].map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
        </div>
      ) : !detail ? (
        <p className="py-12 text-center text-sm text-muted-foreground">Employee not found.</p>
      ) : (
        <div className="space-y-6">
          <Card className="overflow-hidden border-teal-200/80 bg-gradient-to-br from-teal-50/90 via-white to-emerald-50/40 dark:border-teal-900/50 dark:from-teal-950/30 dark:via-card dark:to-emerald-950/20">
            <CardContent className="flex flex-wrap items-center gap-4 pt-6">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-600 text-lg font-semibold text-white">
                {initials(employee.fullName)}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-semibold">{employee.fullName}</h2>
                <p className="text-sm capitalize text-muted-foreground">
                  {[employee.employeeCode, employee.employeeType?.replaceAll("_", " "), employee.phone]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <div className="text-right">
                <p className="text-3xl font-semibold tabular-nums text-teal-800 dark:text-teal-200">
                  {stats.attendancePercent}%
                </p>
                <p className="text-xs text-muted-foreground">attendance this month</p>
                {trend != null ? (
                  <p
                    className={cn(
                      "mt-1 inline-flex items-center gap-1 text-xs font-medium",
                      trend >= 0 ? "text-emerald-700" : "text-rose-700",
                    )}
                  >
                    {trend >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                    {trend >= 0 ? "+" : ""}
                    {trend} vs last month
                  </p>
                ) : null}
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Days present",
                value: `${stats.present}/${stats.total}`,
                icon: CalendarCheck,
                hint: `${stats.checkedOut} full days · ${stats.checkedIn} still in`,
              },
              {
                label: "Hours worked",
                value: formatMinutes(stats.totalMinutes),
                icon: Timer,
                hint: stats.averageMinutes ? `Avg ${formatMinutes(stats.averageMinutes)} / day` : "No completed days",
              },
              {
                label: "Late arrivals",
                value: String(stats.late),
                icon: Clock3,
                hint: "Check-in after 9:15 AM",
              },
              {
                label: "Longest streak",
                value: `${stats.longestPresentStreak}d`,
                icon: UserRound,
                hint: `${stats.onLeave} leave · ${stats.absent} absent · ${stats.pending} not in`,
              },
            ].map((card) => (
              <Card key={card.label} className="border-border/60 py-0 shadow-sm">
                <CardContent className="space-y-1 px-4 py-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <card.icon className="h-3.5 w-3.5" />
                    {card.label}
                  </div>
                  <p className="text-2xl font-semibold tabular-nums">{card.value}</p>
                  <p className="text-xs text-muted-foreground">{card.hint}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardContent className="space-y-4 pt-6">
                <div className="flex items-center gap-2">
                  <CalendarCheck className="h-4 w-4 text-teal-700" />
                  <h3 className="text-sm font-semibold">Monthly calendar</h3>
                </div>
                <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] text-muted-foreground">
                  {weekdayNames.map((name) => (
                    <div key={name}>{name}</div>
                  ))}
                  {cells.map((cell, index) => (
                    <div
                      key={index}
                      className={cn(
                        "flex h-9 items-center justify-center rounded-md text-xs font-medium",
                        cell.day
                          ? cell.status
                            ? `${heatmapColors[cell.status] || "bg-muted"} text-white`
                            : "bg-muted/40 text-muted-foreground"
                          : "",
                      )}
                    >
                      {cell.day || ""}
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> Checked out</span>
                  <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> In now</span>
                  <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Absent</span>
                  <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Leave</span>
                  <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-slate-300" /> Not in</span>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardContent className="space-y-4 pt-6">
                <div className="flex items-center gap-2">
                  <Timer className="h-4 w-4 text-teal-700" />
                  <h3 className="text-sm font-semibold">Hours by weekday</h3>
                </div>
                <div className="space-y-2">
                  {stats.weekdayHours.map((row) => {
                    const max = Math.max(...stats.weekdayHours.map((w) => w.minutes), 1)
                    return (
                      <div key={row.day} className="flex items-center gap-2 text-xs">
                        <span className="w-8 text-muted-foreground">{weekdayNames[row.day]}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-teal-500"
                            style={{ width: `${Math.round((row.minutes / max) * 100)}%` }}
                          />
                        </div>
                        <span className="w-12 text-right tabular-nums">{formatMinutes(row.minutes)}</span>
                      </div>
                    )
                  })}
                </div>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" />
                  {stats.onCampusSessions} on-campus · {stats.offCampusSessions} off-campus check-ins
                </p>
              </CardContent>
            </Card>
          </div>

          <Card className="overflow-hidden py-0">
            <div className="border-b px-4 py-3">
              <h3 className="text-sm font-semibold">Daily history</h3>
              <p className="text-xs text-muted-foreground">{records.length} recorded days this month</p>
            </div>
            <CardContent className="divide-y p-0">
              {records.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No attendance records for this month.
                </p>
              ) : (
                records.map((record) => (
                  <div key={record.id} className="px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium">
                          {format(new Date(isoDate(record.date) + "T12:00:00"), "EEE, d MMM yyyy")}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatTime(record.checkInTime)} → {formatTime(record.checkOutTime)}
                          {record.totalMinutes ? ` · ${formatMinutes(record.totalMinutes)}` : ""}
                          {record.remarks ? ` · ${record.remarks}` : ""}
                        </p>
                      </div>
                      <Badge className={cn("border-transparent", statusStyles[record.status])}>
                        {statusLabel(record.status)}
                      </Badge>
                    </div>
                    {record.sessions?.length ? (
                      <div className="mt-2 space-y-1 rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                        {record.sessions.map((session, index) => (
                          <div key={session.id} className="flex flex-wrap justify-between gap-2">
                            <span>
                              Session {index + 1}: {formatTime(session.checkInTime)} → {formatTime(session.checkOutTime)}
                            </span>
                            <span>
                              {session.checkInOnCampus === true
                                ? "On campus"
                                : session.checkInOnCampus === false
                                  ? "Off campus"
                                  : ""}
                              {session.durationMinutes != null ? ` · ${formatMinutes(session.durationMinutes)}` : ""}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
