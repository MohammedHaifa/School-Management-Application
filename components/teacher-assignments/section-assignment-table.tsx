"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useQueryClient } from "@tanstack/react-query"
import { BookOpen, CheckCircle2, CircleDashed, Loader2, PencilLine } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { initials, toneForName } from "@/components/teacher-assignments/assignment-tones"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  SubjectTeacherSelect,
  UNASSIGNED_TEACHER,
} from "@/components/teacher-assignments/subject-teacher-select"
import { teacherAssignmentsApi } from "@/lib/api/teacher-assignments"
import { toast } from "@/components/ui/sonner"
import type { SectionSubject } from "@/lib/api/section-subjects"
import type { TeacherAssignment } from "@/lib/api/teacher-assignments"

interface SectionAssignmentTableProps {
  subjects: SectionSubject[]
  assignmentsBySubjectId: Map<string, TeacherAssignment>
  academicYearId: string
  sectionKey: string
  isLoading?: boolean
  canWrite?: boolean
  allowAnyTeacher?: boolean
}

function savedTeacherId(assignment: TeacherAssignment | null | undefined) {
  return assignment?.teacherId || UNASSIGNED_TEACHER
}

export function SectionAssignmentTable({
  subjects,
  assignmentsBySubjectId,
  academicYearId,
  sectionKey,
  isLoading,
  canWrite = false,
  allowAnyTeacher,
}: SectionAssignmentTableProps) {
  const queryClient = useQueryClient()
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [eligibility, setEligibility] = useState<Record<string, boolean>>({})
  const [isSaving, setIsSaving] = useState(false)

  const subjectIds = useMemo(() => subjects.map((subject) => subject.id).join(","), [subjects])

  useEffect(() => {
    if (isLoading) return
    const next: Record<string, string> = {}
    for (const subject of subjects) {
      next[subject.id] = savedTeacherId(assignmentsBySubjectId.get(subject.id))
    }
    setDrafts(next)
    setEligibility({})
  }, [sectionKey, subjectIds, isLoading])

  const dirtyCount = subjects.filter((subject) => {
    const saved = savedTeacherId(assignmentsBySubjectId.get(subject.id))
    const draft = drafts[subject.id] ?? saved
    return draft !== saved
  }).length

  const assignedCount = subjects.filter((subject) => {
    const draft = drafts[subject.id] ?? savedTeacherId(assignmentsBySubjectId.get(subject.id))
    return draft !== UNASSIGNED_TEACHER
  }).length

  const handleSave = async () => {
    if (!canWrite || !academicYearId || isSaving) return
    setIsSaving(true)

    const errors: string[] = []
    let changed = 0

    try {
      for (const subject of subjects) {
        const assignment = assignmentsBySubjectId.get(subject.id) || null
        const saved = savedTeacherId(assignment)
        const draft = drafts[subject.id] ?? saved
        if (draft === saved) continue

        const subjectName = subject.subject?.subjectName || "Subject"
        try {
          if (draft === UNASSIGNED_TEACHER) {
            if (assignment) {
              await teacherAssignmentsApi.delete(assignment.id)
              changed += 1
            }
            continue
          }

          if (assignment) {
            await teacherAssignmentsApi.update(assignment.id, { teacherId: draft })
          } else {
            await teacherAssignmentsApi.create(
              {
                academicYearId,
                teacherId: draft,
                sectionSubjectId: subject.id,
                role: "subject_teacher",
              },
              allowAnyTeacher || eligibility[subject.id] === false,
            )
          }
          changed += 1
        } catch (error: any) {
          errors.push(`${subjectName}: ${error?.message || "Failed to save"}`)
        }
      }

      await queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] })

      if (errors.length === 0) {
        toast.success(changed === 1 ? "Saved 1 assignment" : `Saved ${changed} assignments`)
      } else {
        toast.error(errors[0], {
          description: errors.length > 1 ? `${errors.length - 1} more could not be saved` : undefined,
        })
      }
    } finally {
      setIsSaving(false)
    }
  }

  const progress = subjects.length ? Math.round((assignedCount / subjects.length) * 100) : 0

  if (isLoading) {
    return (
      <Card className="overflow-hidden border-violet-200/70 py-0 dark:border-violet-900/50">
        <CardContent className="space-y-3 py-6">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </CardContent>
      </Card>
    )
  }

  if (subjects.length === 0) {
    return (
      <Card className="overflow-hidden border-violet-200/70 bg-gradient-to-br from-violet-50/80 via-white to-purple-50/50 py-0 dark:border-violet-900/50 dark:from-violet-950/30 dark:via-card dark:to-purple-950/20">
        <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-100 text-violet-700 ring-1 ring-violet-200 dark:bg-violet-950 dark:text-violet-200 dark:ring-violet-800">
            <BookOpen className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="font-medium">No subjects on this section</p>
            <p className="text-sm text-muted-foreground">
              Add subjects to the section first, then come back to assign teachers.
            </p>
          </div>
          <Button asChild variant="outline" className="border-violet-200 text-violet-800 hover:bg-violet-50 dark:border-violet-800 dark:text-violet-200">
            <Link href="/section-subjects">Go to section subjects</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="overflow-hidden border-violet-200/80 py-0 shadow-sm dark:border-violet-900/50">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-100 bg-gradient-to-r from-violet-50 via-white to-indigo-50 px-4 py-3 dark:border-violet-900/60 dark:from-violet-950/40 dark:via-card dark:to-indigo-950/30">
        <div>
          <p className="text-sm font-semibold text-violet-950 dark:text-violet-100">Section subjects</p>
          <p className="text-xs text-violet-700/80 dark:text-violet-300/80">
            {assignedCount} of {subjects.length} assigned
          </p>
        </div>
        <div className="flex min-w-40 flex-1 items-center gap-3 sm:max-w-xs sm:flex-none">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-violet-100 dark:bg-violet-950">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="text-xs font-medium text-violet-700 dark:text-violet-300">{progress}%</span>
        </div>
      </div>

      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="border-violet-100 hover:bg-transparent dark:border-violet-900/50">
              <TableHead className="w-[42%] bg-violet-50/80 px-4 text-violet-800 dark:bg-violet-950/30 dark:text-violet-200">
                Subject
              </TableHead>
              <TableHead className="bg-violet-50/80 px-4 text-violet-800 dark:bg-violet-950/30 dark:text-violet-200">
                Teacher
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {subjects.map((subject) => {
              const assignment = assignmentsBySubjectId.get(subject.id) || null
              const saved = savedTeacherId(assignment)
              const value = drafts[subject.id] ?? saved
              const assigned = value !== UNASSIGNED_TEACHER
              const dirty = value !== saved
              const name = subject.subject?.subjectName || "Untitled subject"
              const tone = toneForName(name)

              return (
                <TableRow
                  key={subject.id}
                  className={cn(
                    "border-violet-100/80 dark:border-violet-900/40",
                    dirty
                      ? "bg-violet-50/80 hover:bg-violet-100/70 dark:bg-violet-950/30"
                      : assigned
                        ? "bg-emerald-50/40 hover:bg-emerald-50/70 dark:bg-emerald-950/15"
                        : "bg-amber-50/40 hover:bg-amber-50/70 dark:bg-amber-950/15",
                  )}
                >
                  <TableCell className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-semibold ring-1",
                          tone.chip,
                        )}
                      >
                        {initials(name)}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-foreground">{name}</span>
                          {subject.isElective ? (
                            <Badge className="border-transparent bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200">
                              Elective
                            </Badge>
                          ) : (
                            <Badge className="border-transparent bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              Core
                            </Badge>
                          )}
                        </div>
                        {dirty ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-violet-700 dark:text-violet-300">
                            <PencilLine className="h-3 w-3" />
                            Unsaved
                          </span>
                        ) : assigned ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Assigned
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                            <CircleDashed className="h-3 w-3" />
                            Needs teacher
                          </span>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <SubjectTeacherSelect
                      sectionSubjectId={subject.id}
                      value={value}
                      assignment={assignment}
                      disabled={!canWrite || isSaving}
                      allowAnyTeacher={allowAnyTeacher}
                      dirty={dirty}
                      onChange={(teacherId, meta) => {
                        setDrafts((prev) => ({ ...prev, [subject.id]: teacherId }))
                        setEligibility((prev) => ({ ...prev, [subject.id]: meta.isEligible }))
                      }}
                    />
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>

        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 border-t px-4 py-4",
            dirtyCount > 0
              ? "border-violet-200 bg-gradient-to-r from-violet-50 to-indigo-50 dark:border-violet-800 dark:from-violet-950/50 dark:to-indigo-950/30"
              : "border-violet-100 bg-white dark:border-violet-900/50 dark:bg-card",
          )}
        >
          <p className={cn("text-sm", dirtyCount > 0 ? "font-medium text-violet-800 dark:text-violet-200" : "text-muted-foreground")}>
            {assignedCount} of {subjects.length} subjects assigned
            {dirtyCount > 0 ? ` · ${dirtyCount} unsaved` : ""}
          </p>
          <Button
            onClick={handleSave}
            disabled={!canWrite || isSaving || dirtyCount === 0 || !academicYearId}
            className="bg-violet-600 text-white hover:bg-violet-700 disabled:bg-violet-600/40"
          >
            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {isSaving ? "Saving..." : "Save assignments"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
