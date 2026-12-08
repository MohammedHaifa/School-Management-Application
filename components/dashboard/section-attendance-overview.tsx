"use client"

import { useMemo, useState } from "react"
import { useQueries } from "@tanstack/react-query"
import Link from "next/link"
import {
  ArrowRight,
  CalendarCheck2,
  CalendarOff,
  ChartColumn,
  ChartPie,
  Clock3,
  Clock4,
  ShieldCheck,
  UserX,
  type LucideIcon,
} from "lucide-react"
import { useSections } from "@/hooks/use-sections"
import { attendanceApi, type AttendanceSummary } from "@/lib/api/attendance"
import type { Section } from "@/lib/api/sections"
import { InsightPanel, InsightDonut, InsightProgress, InsightBars } from "./insight-charts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const ZERO: AttendanceSummary = {
  totalSessions: 0,
  totalMarks: 0,
  present: 0,
  absent: 0,
  late: 0,
  halfDay: 0,
  excused: 0,
  leave: 0,
}

const iconTone: Record<string, string> = {
  emerald: "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  rose: "bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
  amber: "bg-amber-500/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
  cyan: "bg-cyan-500/10 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-400",
  violet: "bg-violet-500/10 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400",
  blue: "bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
}

function combine(a: AttendanceSummary, b: AttendanceSummary): AttendanceSummary {
  return {
    totalSessions: a.totalSessions + b.totalSessions,
    totalMarks: a.totalMarks + b.totalMarks,
    present: a.present + b.present,
    absent: a.absent + b.absent,
    late: a.late + b.late,
    halfDay: a.halfDay + b.halfDay,
    excused: a.excused + b.excused,
    leave: a.leave + b.leave,
  }
}

function sectionLabel(section: Section): string {
  return [section.grade?.gradeName, section.sectionName].filter(Boolean).join(" · ") || section.sectionName
}

/** Present + late + half-day are treated as "attended", mirroring the KPI donut. */
function attendanceRate(summary: AttendanceSummary): number {
  if (!summary.totalMarks) return 0
  const attended = summary.present + summary.late + summary.halfDay
  return Math.round((attended / summary.totalMarks) * 1000) / 10
}

type StatDef = { label: string; value: number; icon: LucideIcon; tone: keyof typeof iconTone }

export function SectionAttendanceOverview({ academicYearId }: { academicYearId?: string | null }) {
  const { data: sectionsData, isLoading: sectionsLoading } = useSections()
  const [activeId, setActiveId] = useState<string>("all")

  const sections = useMemo<Section[]>(() => {
    const payload = sectionsData as { data?: { rows?: Section[] }; rows?: Section[] } | undefined
    if (!payload) return []
    const rows = payload.data?.rows
    if (Array.isArray(rows)) return rows
    if (Array.isArray(payload.rows)) return payload.rows
    return []
  }, [sectionsData])

  const summaries = useQueries({
    queries: sections.map((section) => ({
      queryKey: ["attendance-summary", "section", section.id, academicYearId],
      queryFn: async (): Promise<AttendanceSummary> => {
        const response = await attendanceApi.getAttendanceSummary(
          academicYearId ? { sectionId: section.id, academicYearId } : { sectionId: section.id },
        )
        return response.data
      },
      enabled: sections.length > 0,
    })),
  })

  const loading = sectionsLoading || summaries.some((q) => q.isLoading)
  const rows = sections.map((section, index) => ({
    section,
    summary: summaries[index]?.data ?? ZERO,
  }))

  const scope =
    activeId === "all"
      ? rows.reduce((acc, row) => combine(acc, row.summary), ZERO)
      : rows.find((row) => row.section.id === activeId)?.summary ?? ZERO

  const selectedSection = activeId === "all" ? undefined : rows.find((row) => row.section.id === activeId)?.section

  const stats: StatDef[] = [
    { label: "Present", value: scope.present, icon: CalendarCheck2, tone: "emerald" },
    { label: "Absent", value: scope.absent, icon: UserX, tone: "rose" },
    { label: "Late", value: scope.late, icon: Clock3, tone: "amber" },
    { label: "Half day", value: scope.halfDay, icon: Clock4, tone: "cyan" },
    { label: "Excused", value: scope.excused, icon: ShieldCheck, tone: "violet" },
    { label: "Leave", value: scope.leave, icon: CalendarOff, tone: "blue" },
  ]

  const donutData = stats.map((s) => ({ name: s.label, value: s.value }))
  const perSection = rows
    .map((row) => ({ name: sectionLabel(row.section), value: attendanceRate(row.summary) }))
    .sort((a, b) => b.value - a.value)

  if (loading) {
    return (
      <section className="space-y-4">
        <Skeleton className="h-6 w-48 rounded" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </section>
    )
  }

  if (sections.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-border/70 p-6 text-center text-sm text-muted-foreground">
        No sections available yet. Create sections to see attendance across the school.
      </section>
    )
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
            Section attendance
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Attendance recorded {academicYearId ? "this academic year" : "across recorded sessions"} · present, late and half-day count as attended
          </p>
        </div>
        <Button asChild variant="ghost" size="sm" className="h-8 text-xs">
          <Link href="/attendance/register">
            View register
            <ArrowRight className="ml-1 h-3 w-3" />
          </Link>
        </Button>
      </div>

      {/* Section toggles */}
      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Sections">
        <button
          type="button"
          aria-pressed={activeId === "all"}
          onClick={() => setActiveId("all")}
          className={cn(
            "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
            activeId === "all"
              ? "gradient-primary text-primary-foreground shadow-sm"
              : "border border-border/60 bg-card/60 text-muted-foreground hover:bg-muted",
          )}
        >
          All sections
        </button>
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            aria-pressed={activeId === section.id}
            onClick={() => setActiveId(section.id)}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
              activeId === section.id
                ? "gradient-primary text-primary-foreground shadow-sm"
                : "border border-border/60 bg-card/60 text-muted-foreground hover:bg-muted",
            )}
          >
            {sectionLabel(section)}
          </button>
        ))}
      </div>

      {/* Mini stat cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-border/60 bg-card/50 p-3">
            <div className="flex items-center gap-2">
              <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg", iconTone[stat.tone])}>
                <stat.icon className="h-4 w-4" />
              </span>
              <span className="truncate text-xs text-muted-foreground">{stat.label}</span>
            </div>
            <p className="mt-2 text-xl font-bold leading-none tabular-nums">{stat.value.toLocaleString("en-IN")}</p>
          </div>
        ))}
      </div>

      {/* Pictorial / statistical panels */}
      <div className="grid gap-6 lg:grid-cols-2">
        <InsightPanel
          icon={ChartPie}
          title="Attendance mix"
          description={
            activeId === "all"
              ? "All sections · recorded marks"
              : `${selectedSection ? sectionLabel(selectedSection) : "Selected section"} · recorded marks`
          }
        >
          <InsightDonut recordLabel="marks" label="Marks" data={donutData} />
        </InsightPanel>
        <InsightPanel
          icon={ChartColumn}
          title={activeId === "all" ? "Attendance rate by section" : "Status breakdown"}
          description={activeId === "all" ? "Percentage of marks attended per section" : "Marks recorded for this section"}
        >
          {activeId === "all" ? (
            <InsightProgress data={perSection} unit="%" maximum={100} />
          ) : (
            <InsightBars data={donutData} unit="" />
          )}
        </InsightPanel>
      </div>

      {/* Live table — all sections */}
      {activeId === "all" && (
        <Card className="glass-glossy rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Section-wise attendance</CardTitle>
            <CardDescription>Recorded marks per section · current selection</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-border/60 text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Section</th>
                    <th className="py-2 pr-3 font-medium">Present</th>
                    <th className="py-2 pr-3 font-medium">Absent</th>
                    <th className="py-2 pr-3 font-medium">Late</th>
                    <th className="py-2 pr-3 font-medium">Half day</th>
                    <th className="py-2 pr-3 font-medium">Excused / leave</th>
                    <th className="py-2 pl-3 font-medium">Attendance</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const rate = attendanceRate(row.summary)
                    return (
                      <tr key={row.section.id} className="border-b border-border/40 last:border-0">
                        <td className="py-2.5 pr-3 font-medium">{sectionLabel(row.section)}</td>
                        <td className="py-2.5 pr-3 tabular-nums text-emerald-600 dark:text-emerald-400">{row.summary.present.toLocaleString("en-IN")}</td>
                        <td className="py-2.5 pr-3 tabular-nums text-rose-600 dark:text-rose-400">{row.summary.absent.toLocaleString("en-IN")}</td>
                        <td className="py-2.5 pr-3 tabular-nums">{row.summary.late.toLocaleString("en-IN")}</td>
                        <td className="py-2.5 pr-3 tabular-nums">{row.summary.halfDay.toLocaleString("en-IN")}</td>
                        <td className="py-2.5 pr-3 tabular-nums">{((row.summary.excused ?? 0) + (row.summary.leave ?? 0)).toLocaleString("en-IN")}</td>
                        <td className="py-2.5 pl-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 min-w-24 flex-1 overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400"
                                style={{ width: `${Math.min(100, rate)}%` }}
                              />
                            </div>
                            <span className="w-12 shrink-0 text-right tabular-nums text-muted-foreground">{rate}%</span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </section>
  )
}

