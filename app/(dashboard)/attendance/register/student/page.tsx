"use client"

import { useMemo, useState } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { format } from "date-fns"
import {
  Loader2,
  ArrowLeft,
  Users,
  CalendarCheck,
  LayoutDashboard,
} from "lucide-react"
import Link from "next/link"
import { Suspense } from "react"

import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { DownloadPdfButton } from "@/components/print/download-pdf-button"
import { printDocumentsApi } from "@/lib/api/print-documents"
import { Card, CardContent } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import {
  attendanceApi,
  type StudentAttendanceDetail,
} from "@/lib/api/attendance"
import { useQuery } from "@tanstack/react-query"
import { AttendanceHeatmap } from "@/components/parent/attendance-heatmap"
import { AttendanceSummaryCard } from "@/components/parent/attendance-summary-card"
import type { ChildAttendanceRecord } from "@/hooks/use-parent-portal"
import { cn } from "@/lib/utils"
import { staffStudentDashboardHref } from "@/lib/api/students"

function StudentAttendanceByRollPage() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const sectionId = searchParams.get("sectionId") || ""
  const rollNumber = searchParams.get("rollNumber") || ""
  const fromStaff = searchParams.get("from") === "staff"

  const [month, setMonth] = useState(() => {
    const m = searchParams.get("month")
    return m ? parseInt(m) : new Date().getMonth() + 1
  })
  const [year, setYear] = useState(() => {
    const y = searchParams.get("year")
    return y ? parseInt(y) : new Date().getFullYear()
  })

  const { data, isLoading } = useQuery({
    queryKey: ["attendance-student-detail", sectionId, rollNumber, month, year],
    queryFn: () => attendanceApi.getStudentAttendanceDetail({ sectionId, rollNumber }, month, year),
    enabled: !!sectionId && !!rollNumber,
  })

  const detail = (data as { data?: StudentAttendanceDetail })?.data as StudentAttendanceDetail | undefined
  const stats = detail?.stats
  const marks = detail?.marks || []
  const student = detail?.student
  const enrollmentId = detail?.enrollmentId

  const heatmapRecords: ChildAttendanceRecord[] = useMemo(
    () =>
      marks.map((m, i) => ({
        id: m.id || `${m.date}-${i}`,
        sessionId: m.sessionId,
        date: typeof m.date === "string" ? m.date.slice(0, 10) : String(m.date).slice(0, 10),
        status: m.status,
        remarks: m.remarks,
        sessionLabel: m.attendanceType,
        attendanceTypeName: m.attendanceType,
        attendanceTypeCategory: m.attendanceTypeCategory ?? null,
      })),
    [marks],
  )

  const handleBack = () => {
    const courseId = searchParams.get("courseId")
    const gradeId = searchParams.get("gradeId")
    const sp = new URLSearchParams()
    sp.set("month", String(month))
    sp.set("year", String(year))
    if (courseId) sp.set("courseId", courseId)
    if (gradeId) sp.set("gradeId", gradeId)
    if (sectionId) sp.set("sectionId", sectionId)
    const qs = sp.toString()
    router.push(`/attendance/register${qs ? `?${qs}` : ""}`)
  }

  const dashboardHref = enrollmentId ? staffStudentDashboardHref(enrollmentId) : null
  const title = rollNumber ? `Roll ${rollNumber}` : "Student Attendance"
  const subtitle = [
    student?.fullName,
    student?.gradeName,
    student?.sectionName && `Sec ${student.sectionName}`,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6 pb-10"
    >
      <Breadcrumbs
        items={[
          { label: "Attendance", href: "/attendance" },
          { label: "Attendance Register", href: "/attendance/register" },
          { label: rollNumber ? `Roll ${rollNumber}` : "Student Detail" },
        ]}
      />
      <PageHeader
        title={title}
        description={subtitle || "Monthly attendance by section roll number"}
      >
        <div className="flex flex-wrap gap-2">
          <DownloadPdfButton
            disabled={!enrollmentId}
            onDownload={() => printDocumentsApi.attendanceStudent(enrollmentId!, month, year)}
          />
          {dashboardHref && (
            <Button variant="outline" size="sm" asChild>
              <Link href={dashboardHref}>
                <LayoutDashboard className="mr-2 h-4 w-4" />
                Student Dashboard
              </Link>
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={handleBack}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Register
          </Button>
        </div>
      </PageHeader>

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={String(month)} onValueChange={(v) => setMonth(parseInt(v))}>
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
            <Select value={String(year)} onValueChange={(v) => setYear(parseInt(v))}>
              <SelectTrigger className="w-[100px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[2024, 2025, 2026, 2027, 2028].map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fromStaff && (
              <span className="text-xs font-medium text-primary bg-primary/8 rounded-full px-2.5 py-1">
                Staff view
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {!sectionId || !rollNumber ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Users className="h-10 w-10 text-muted-foreground/50 mb-3" />
          <p className="text-sm text-muted-foreground">Select a section roll number from the register</p>
        </div>
      ) : isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !detail ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Users className="h-10 w-10 text-muted-foreground/50 mb-3" />
          <p className="text-sm text-muted-foreground">No data available for this roll number</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-2xl border border-border/50 bg-card/50 backdrop-blur-sm p-4 sm:p-5">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
                <span className="text-lg font-bold text-primary tabular-nums">
                  {rollNumber}
                </span>
              </div>
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-foreground truncate">
                  Roll {rollNumber}
                </h2>
                <p className="text-sm text-muted-foreground truncate">
                  {subtitle || "Section attendance"}
                </p>
              </div>
            </div>
          </div>

          <AttendanceSummaryCard
            present={stats?.present ?? 0}
            absent={stats?.absent ?? 0}
            late={stats?.late ?? 0}
            totalSchoolDays={stats?.total ?? marks.length}
            uniqueDays={
              stats?.uniqueDays ??
              new Set(heatmapRecords.map((r) => r.date)).size
            }
          />

          <div>
            <div className="flex items-center gap-2 mb-4">
              <CalendarCheck className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground/70">
                Daily View
              </h3>
            </div>
            <AttendanceHeatmap records={heatmapRecords} month={month} year={year} />
          </div>

          <div>
            <div className="flex items-center gap-2 mb-3">
              <CalendarCheck className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground/70">
                Session log
              </h3>
            </div>
            {marks.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground py-8 rounded-2xl border border-border/50 bg-card/40">
                No attendance marks for this month
              </p>
            ) : (
              <div className="rounded-2xl border border-border/50 bg-card/50 divide-y divide-border/40 overflow-hidden">
                {[...marks]
                  .sort((a, b) => String(b.date).localeCompare(String(a.date)))
                  .map((mark, i) => (
                    <div
                      key={mark.id || `${mark.date}-${mark.sessionId || i}`}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-foreground truncate">
                          {mark.attendanceType || "Session"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {mark.date
                            ? format(new Date(mark.date + (String(mark.date).length === 10 ? "T12:00:00" : "")), "dd MMM yyyy")
                            : "N/A"}
                          {mark.remarks ? ` · ${mark.remarks}` : ""}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize",
                          mark.status === "present" && "bg-emerald-500/15 text-emerald-700",
                          mark.status === "absent" && "bg-red-500/15 text-red-700",
                          mark.status === "late" && "bg-amber-500/15 text-amber-800",
                          mark.status === "half_day" && "bg-orange-500/15 text-orange-800",
                          mark.status === "leave" && "bg-violet-500/15 text-violet-700",
                          mark.status === "excused" && "bg-sky-500/15 text-sky-700",
                          ![
                            "present",
                            "absent",
                            "late",
                            "half_day",
                            "leave",
                            "excused",
                          ].includes(mark.status) && "bg-muted text-muted-foreground"
                        )}
                      >
                        {String(mark.status).replace(/_/g, " ")}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}
    </motion.div>
  )
}

export default function StudentAttendanceDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <StudentAttendanceByRollPage />
    </Suspense>
  )
}
