"use client"

import { useMemo, useState } from "react"
import { motion } from "framer-motion"
import { Sparkles, UserCog } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { SectionAssignmentTable } from "@/components/teacher-assignments/section-assignment-table"
import { useAcademicYears, useActiveAcademicYear } from "@/hooks/use-academic-years"
import { usePermission } from "@/hooks/use-permission"
import { useSectionSubjects } from "@/hooks/use-section-subjects"
import { useTeacherAssignments } from "@/hooks/use-teacher-assignments"
import type { AcademicYear } from "@/lib/api/academic-years"
import type { SectionSubject } from "@/lib/api/section-subjects"
import type { TeacherAssignment } from "@/lib/api/teacher-assignments"

export default function TeacherAssignmentsPage() {
  const canWrite = usePermission("teacher-assignments:write")
  const { data: yearsRes } = useAcademicYears()
  const { data: activeRes } = useActiveAcademicYear()
  const years: AcademicYear[] = yearsRes?.data?.rows || yearsRes?.data || []
  const activeYear = activeRes?.data

  const [academicYearId, setAcademicYearId] = useState("")
  const [courseId, setCourseId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")
  const [allowAnyTeacher, setAllowAnyTeacher] = useState(false)

  const resolvedAyId = academicYearId || activeYear?.id || years[0]?.id || ""
  const selectedYear = years.find((year) => year.id === resolvedAyId)

  const { data: sectionSubjectsData, isLoading: subjectsLoading } = useSectionSubjects(
    sectionId ? { sectionId } : undefined,
    { enabled: Boolean(sectionId) },
  )
  const { data: assignmentsData, isLoading: assignmentsLoading } = useTeacherAssignments(
    resolvedAyId ? { academicYearId: resolvedAyId } : undefined,
    { enabled: Boolean(resolvedAyId && sectionId) },
  )

  const subjects = useMemo(() => {
    const rows = (sectionSubjectsData || []) as SectionSubject[]
    return [...rows].sort((a, b) =>
      (a.subject?.subjectName || "").localeCompare(b.subject?.subjectName || ""),
    )
  }, [sectionSubjectsData])

  const assignmentsBySubjectId = useMemo(() => {
    const map = new Map<string, TeacherAssignment>()
    for (const assignment of assignmentsData || []) {
      if (assignment.sectionSubjectId && assignment.role === "subject_teacher") {
        map.set(assignment.sectionSubjectId, assignment)
      }
    }
    return map
  }, [assignmentsData])

  return (
    <>
      <Breadcrumbs items={[{ label: "Staff & Curriculum", href: "/staff-curriculum" }, { label: "Teacher Assignments" }]} />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Teacher Assignments"
          description="Select a section, choose a teacher for each subject, then click Save assignments"
        />

        <Card className="relative overflow-hidden border-violet-200/80 bg-gradient-to-br from-violet-50/90 via-white to-indigo-50/50 shadow-sm dark:border-violet-900/50 dark:from-violet-950/35 dark:via-card dark:to-indigo-950/20">
          <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-violet-300/30 blur-2xl dark:bg-violet-600/20" />
          <div className="pointer-events-none absolute -bottom-16 left-10 h-28 w-28 rounded-full bg-indigo-300/25 blur-2xl dark:bg-indigo-600/15" />
          <CardContent className="relative space-y-4 pt-6">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-500 text-white shadow-sm">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-violet-950 dark:text-violet-100">Choose a section</p>
                <p className="text-xs text-violet-700/80 dark:text-violet-300/80">
                  Filters stay on this page so you can move through classes quickly
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div className="space-y-2">
                <Label>Academic year</Label>
                <Select value={resolvedAyId} onValueChange={setAcademicYearId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select year" />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((year) => (
                      <SelectItem key={year.id} value={year.id}>
                        {year.name}
                        {year.status === "active" ? " (active)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-3">
                <HierarchicalFilter
                  filters={["courses", "grades", "sections"]}
                  values={{ courseId, gradeId, sectionId }}
                  onChange={(values) => {
                    setCourseId(values.courseId || "")
                    setGradeId(values.gradeId || "")
                    setSectionId(values.sectionId || "")
                  }}
                  labels={{
                    courseId: "Course",
                    gradeId: "Grade",
                    sectionId: "Section",
                  }}
                  autoSelectFirst={false}
                  persistFilters
                  compact
                />
              </div>
            </div>

            {selectedYear && selectedYear.status !== "active" ? (
              <p className="text-sm text-amber-600 dark:text-amber-400">
                Assignments can only be saved on an active academic year.
              </p>
            ) : null}

            <label className="inline-flex items-center gap-2 rounded-lg border border-violet-200/80 bg-white/70 px-3 py-2 text-sm text-violet-900 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-100">
              <Checkbox
                checked={allowAnyTeacher}
                onCheckedChange={(checked) => setAllowAnyTeacher(checked === true)}
                disabled={!canWrite}
              />
              Show all teachers (skip capability filter)
            </label>
          </CardContent>
        </Card>

        {!sectionId ? (
          <Card className="overflow-hidden border-dashed border-violet-300/80 bg-gradient-to-br from-violet-50/70 via-white to-purple-50/40 dark:border-violet-800 dark:from-violet-950/25 dark:via-card dark:to-purple-950/15">
            <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-500 text-white shadow-md">
                <UserCog className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <p className="font-medium text-violet-950 dark:text-violet-100">Select a section to start</p>
                <p className="max-w-sm text-sm text-violet-700/80 dark:text-violet-300/80">
                  Choose course, grade, and section above. Subjects for that section will appear here.
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <SectionAssignmentTable
            subjects={subjects}
            assignmentsBySubjectId={assignmentsBySubjectId}
            academicYearId={resolvedAyId}
            sectionKey={`${resolvedAyId}:${sectionId}`}
            isLoading={subjectsLoading || assignmentsLoading}
            canWrite={canWrite && selectedYear?.status === "active"}
            allowAnyTeacher={allowAnyTeacher}
          />
        )}
      </motion.div>
    </>
  )
}
