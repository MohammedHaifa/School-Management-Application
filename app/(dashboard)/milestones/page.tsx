"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { CalendarRange, MoreVertical, Plus, Trash2, Pencil } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { MilestoneDialog } from "@/components/milestones/milestone-dialog"
import { useAcademicYears, useActiveAcademicYear } from "@/hooks/use-academic-years"
import { useSectionSubjects } from "@/hooks/use-section-subjects"
import {
  useDeleteMilestone,
  useMilestoneProgress,
  useMilestoneWeeks,
} from "@/hooks/use-milestones"
import { usePermission } from "@/hooks/use-permission"
import type { AcademicYear } from "@/lib/api/academic-years"
import type { SectionSubject } from "@/lib/api/section-subjects"
import type { ProgressWeekRow, SubjectMilestone, WeekMatchStatus } from "@/lib/api/milestones"
import { cn } from "@/lib/utils"
import { Loader2 } from "lucide-react"

function WeekRowActions({
  row,
  canWrite,
  onEdit,
  onCreate,
  onDelete,
}: {
  row: ProgressWeekRow
  canWrite: boolean
  onEdit: (milestone: SubjectMilestone) => void
  onCreate: (weekNumber: number) => void
  onDelete: (id: string) => void
}) {
  if (!canWrite) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm">
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {row.milestone ? (
          <>
            <DropdownMenuItem onClick={() => onEdit(row.milestone!)}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive"
              onClick={() => {
                if (confirm("Remove this week’s milestone?")) {
                  onDelete(row.milestone!.id)
                }
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Clear
            </DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuItem onClick={() => onCreate(row.weekNumber)}>
            <Plus className="mr-2 h-4 w-4" />
            Add milestone
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function WeekSyllabusLinks({ row }: { row: ProgressWeekRow }) {
  if (!row.milestone || (!row.milestone.units.length && !row.milestone.topics.length)) {
    return <span className="text-xs text-muted-foreground">No links</span>
  }
  return (
    <div className="flex flex-wrap gap-1">
      {row.milestone.units.map((u) => (
        <Badge
          key={u.id}
          variant="secondary"
          className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
        >
          Unit · {u.title}
        </Badge>
      ))}
      {row.milestone.topics.map((t) => (
        <Badge
          key={t.id}
          variant="secondary"
          className="bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200"
        >
          {t.unitTitle ? `${t.unitTitle} → ` : ""}
          {t.title}
        </Badge>
      ))}
    </div>
  )
}

function WeekDiarySummary({ row }: { row: ProgressWeekRow }) {
  if (row.diaryCount <= 0) {
    return <span className="text-xs text-muted-foreground">No diary</span>
  }
  return (
    <div className="text-xs text-muted-foreground">
      <span className="font-semibold text-foreground">{row.diaryCount}</span>
      <div className="mt-0.5 space-y-1">
        {row.diaryLogs.map((d) => {
          const tags = [
            ...(d.units || []).map((u) => u.title).filter(Boolean),
            ...(d.topics || []).map((t) => t.title).filter(Boolean),
          ]
          return (
            <div key={d.id}>
              {d.type}: {d.title}
              {tags.length > 0 && (
                <div className="text-[10px] text-muted-foreground">{tags.join(" · ")}</div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function matchBadge(status: WeekMatchStatus) {
  const map: Record<WeekMatchStatus, { label: string; className: string }> = {
    on_track: {
      label: "On track",
      className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
    },
    gap: {
      label: "Gap",
      className: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
    },
    diary_only: {
      label: "Diary only",
      className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
    },
    empty: {
      label: "Empty",
      className: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    },
  }
  const m = map[status]
  return (
    <Badge variant="secondary" className={m.className}>
      {m.label}
    </Badge>
  )
}

export default function MilestonesPage() {
  const canWrite = usePermission("milestones:write")
  const { data: yearsRes } = useAcademicYears()
  const { data: activeRes } = useActiveAcademicYear()
  const years: AcademicYear[] = yearsRes?.data?.rows || yearsRes?.data || []
  const activeYear = activeRes?.data

  const [academicYearId, setAcademicYearId] = useState("")
  const [courseId, setCourseId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")
  const [subjectId, setSubjectId] = useState("")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<SubjectMilestone | null>(null)
  const [defaultWeek, setDefaultWeek] = useState<number | undefined>()

  const resolvedAyId = academicYearId || activeYear?.id || years[0]?.id || ""

  const { data: sectionSubjectsData } = useSectionSubjects(
    sectionId ? { sectionId } : undefined
  )
  const sectionSubjects = (sectionSubjectsData || []) as SectionSubject[]

  const { data: weeksData, isLoading: weeksLoading } = useMilestoneWeeks(
    resolvedAyId || null
  )
  const weeks = weeksData?.weeks || []
  const currentWeek = weeksData?.currentWeekNumber || 1

  const progressParams =
    resolvedAyId && sectionId && subjectId
      ? { academicYearId: resolvedAyId, sectionId, subjectId }
      : null

  const { data: progress, isLoading: progressLoading } =
    useMilestoneProgress(progressParams)
  const deleteMs = useDeleteMilestone()

  const rows: ProgressWeekRow[] = progress?.weeks || []
  const summary = progress?.summary

  const selectedSubjectName =
    sectionSubjects.find((s) => s.subjectId === subjectId)?.subject?.subjectName ||
    "Subject"

  const openCreate = (weekNumber?: number) => {
    setEditing(null)
    setDefaultWeek(weekNumber || currentWeek)
    setDialogOpen(true)
  }

  const openEdit = (ms: SubjectMilestone) => {
    setEditing(ms)
    setDefaultWeek(ms.weekNumber)
    setDialogOpen(true)
  }

  return (
    <>
      <Breadcrumbs items={[{ label: "Weekly milestones" }]} />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6"
      >
        <PageHeader
          title="Weekly milestones"
          description="Subject pacing by week. Multi-link syllabus units/topics. Progress compares milestones to diary (classwork + homework)."
        >
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link href="/milestones/progress">Progress view</Link>
            </Button>
            {canWrite && (
              <Button
                onClick={() => openCreate()}
                disabled={!sectionId || !subjectId}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add milestone
              </Button>
            )}
          </div>
        </PageHeader>

        <Card>
          <CardContent className="pt-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Academic year</label>
                <Select value={resolvedAyId} onValueChange={setAcademicYearId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select year" />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((y) => (
                      <SelectItem key={y.id} value={y.id}>
                        {y.name}
                        {y.status === "active" ? " (active)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-3">
                <HierarchicalFilter
                  filters={["courses", "grades", "sections"]}
                  values={{ courseId, gradeId, sectionId }}
                  onChange={(v) => {
                    setCourseId(v.courseId || "")
                    setGradeId(v.gradeId || "")
                    setSectionId(v.sectionId || "")
                    setSubjectId("")
                  }}
                  compact
                />
              </div>
            </div>
            <div className="space-y-2 max-w-sm">
              <label className="text-sm font-medium">Subject</label>
              <Select
                value={subjectId}
                onValueChange={setSubjectId}
                disabled={!sectionId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  {sectionSubjects.map((ss) => (
                    <SelectItem key={ss.id} value={ss.subjectId}>
                      {ss.subject?.subjectName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {sectionId && subjectId && summary && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground">Syllabus topics done</p>
                <p className="text-2xl font-bold">
                  {summary.syllabusCoverage.percent ?? "—"}
                  {summary.syllabusCoverage.percent != null ? "%" : ""}
                </p>
                <p className="text-xs text-muted-foreground">
                  {summary.syllabusCoverage.done}/{summary.syllabusCoverage.total}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground">On track weeks</p>
                <p className="text-2xl font-bold text-emerald-600">{summary.onTrack}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground">Gaps</p>
                <p className="text-2xl font-bold text-red-600">{summary.gap}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground">Empty weeks</p>
                <p className="text-2xl font-bold">{summary.empty}</p>
                <p className="text-xs text-muted-foreground">
                  {summary.diaryOnly} diary-only
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {!sectionId || !subjectId ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Select section and subject to plan weekly milestones.
            </CardContent>
          </Card>
        ) : weeksLoading || progressLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Card className="overflow-hidden">
            <div className="px-4 py-3 border-b flex items-center gap-2 text-sm text-muted-foreground">
              <CalendarRange className="h-4 w-4" />
              {selectedSubjectName} · current week <strong className="text-foreground">W{currentWeek}</strong>
            </div>
            <div className="divide-y md:hidden">
              {rows.map((row) => {
                const isCurrent = row.weekNumber === currentWeek
                return (
                  <div
                    key={row.weekNumber}
                    className={cn("space-y-3 px-4 py-3", isCurrent && "bg-primary/5")}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold">W{row.weekNumber}</div>
                        <div className="text-xs text-muted-foreground">
                          {row.startDate} – {row.endDate}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {matchBadge(row.matchStatus)}
                        <WeekRowActions
                          row={row}
                          canWrite={canWrite}
                          onEdit={openEdit}
                          onCreate={openCreate}
                          onDelete={(id) => deleteMs.mutate(id)}
                        />
                      </div>
                    </div>
                    <div>
                      {row.milestone ? (
                        <>
                          <div className="font-medium">{row.milestone.title}</div>
                          {row.milestone.notes ? (
                            <div className="text-xs text-muted-foreground">{row.milestone.notes}</div>
                          ) : null}
                        </>
                      ) : (
                        <span className="text-sm text-muted-foreground">No milestone</span>
                      )}
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Syllabus
                      </p>
                      <WeekSyllabusLinks row={row} />
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Diary
                      </p>
                      <WeekDiarySummary row={row} />
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Week</th>
                    <th className="px-4 py-3 font-medium">Milestone</th>
                    <th className="px-4 py-3 font-medium">Syllabus links</th>
                    <th className="px-4 py-3 font-medium">Diary</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium"></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const isCurrent = row.weekNumber === currentWeek
                    return (
                      <tr
                        key={row.weekNumber}
                        className={cn(
                          "border-b last:border-0",
                          isCurrent && "bg-primary/5"
                        )}
                      >
                        <td className="px-4 py-3 align-top">
                          <div className="font-semibold">W{row.weekNumber}</div>
                          <div className="text-xs text-muted-foreground">
                            {row.startDate} – {row.endDate}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top max-w-xs">
                          {row.milestone ? (
                            <>
                              <div className="font-medium">{row.milestone.title}</div>
                              {row.milestone.notes && (
                                <div className="text-xs text-muted-foreground">
                                  {row.milestone.notes}
                                </div>
                              )}
                            </>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 align-top">
                          <WeekSyllabusLinks row={row} />
                        </td>
                        <td className="px-4 py-3 align-top max-w-[200px]">
                          <WeekDiarySummary row={row} />
                        </td>
                        <td className="px-4 py-3 align-top">
                          {matchBadge(row.matchStatus)}
                        </td>
                        <td className="px-4 py-3 align-top text-right">
                          <WeekRowActions
                            row={row}
                            canWrite={canWrite}
                            onEdit={openEdit}
                            onCreate={openCreate}
                            onDelete={(id) => deleteMs.mutate(id)}
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </motion.div>

      {canWrite && resolvedAyId && sectionId && subjectId && (
        <MilestoneDialog
          open={dialogOpen}
          onOpenChange={(o) => {
            setDialogOpen(o)
            if (!o) setEditing(null)
          }}
          academicYearId={resolvedAyId}
          sectionId={sectionId}
          subjectId={subjectId}
          weeks={weeks}
          defaultWeekNumber={defaultWeek}
          milestone={editing}
        />
      )}
    </>
  )
}
