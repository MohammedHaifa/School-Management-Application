"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { format } from "date-fns"
import {
  BookOpenCheck,
  Copy,
  Eye,
  FilePlus2,
  Loader2,
  MoreVertical,
} from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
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
import {
  CreateSyllabusPlanDialog,
  type SyllabusPlanTarget,
} from "@/components/syllabus/create-syllabus-plan-dialog"
import { useAcademicYears, useActiveAcademicYear } from "@/hooks/use-academic-years"
import { useSectionSubjects } from "@/hooks/use-section-subjects"
import { useCreateSyllabusPlan, useSyllabusPlans } from "@/hooks/use-syllabus"
import { usePermission } from "@/hooks/use-permission"
import { toast } from "@/components/ui/sonner"
import type { AcademicYear } from "@/lib/api/academic-years"
import type { SectionSubject } from "@/lib/api/section-subjects"
import type { SyllabusPlan } from "@/lib/api/syllabus"

type SyllabusListRow = SectionSubject & {
  plan: SyllabusPlan | null
  planStatus: string
  coverage: string
  planUpdatedAt: string | null
}

function planTitle(row: SyllabusListRow, academicYearName: string) {
  return [
    row.section?.grade?.gradeName,
    row.section?.sectionName,
    row.subject?.subjectName,
    academicYearName,
  ]
    .filter(Boolean)
    .join(" · ")
}

function toTarget(row: SyllabusListRow): SyllabusPlanTarget {
  return {
    sectionSubjectId: row.id,
    subjectId: row.subjectId || row.subject?.id,
    subjectName: row.subject?.subjectName,
    gradeName: row.section?.grade?.gradeName,
    sectionName: row.section?.sectionName,
  }
}

export default function SyllabusListPage() {
  const router = useRouter()
  const canWrite = usePermission("syllabus:write")
  const createPlan = useCreateSyllabusPlan()
  const { data: yearsRes, isLoading: yearsLoading } = useAcademicYears()
  const { data: activeRes } = useActiveAcademicYear()
  const years: AcademicYear[] = yearsRes?.data?.rows || yearsRes?.data || []
  const activeYear = activeRes?.data

  const [academicYearId, setAcademicYearId] = useState<string>("")
  const [courseId, setCourseId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")
  const [templateOpen, setTemplateOpen] = useState(false)
  const [templateTarget, setTemplateTarget] = useState<SyllabusPlanTarget | null>(null)
  const [creatingId, setCreatingId] = useState<string | null>(null)

  const resolvedAyId = academicYearId || activeYear?.id || years[0]?.id || ""

  const ssFilters = useMemo(() => {
    const f: Record<string, string> = {}
    if (sectionId) f.sectionId = sectionId
    else if (gradeId) f.gradeId = gradeId
    else if (courseId) f.courseId = courseId
    return f
  }, [sectionId, gradeId, courseId])

  const { data: sectionSubjectsData, isLoading: ssLoading } = useSectionSubjects(
    Object.keys(ssFilters).length ? ssFilters : undefined
  )
  const sectionSubjects = (sectionSubjectsData || []) as SectionSubject[]

  const planFilters = useMemo(() => {
    if (!resolvedAyId) return undefined
    const f: Record<string, string> = { academicYearId: resolvedAyId }
    if (sectionId) f.sectionId = sectionId
    if (gradeId) f.gradeId = gradeId
    if (courseId) f.courseId = courseId
    return f
  }, [resolvedAyId, sectionId, gradeId, courseId])

  const { data: plansData, isLoading: plansLoading } = useSyllabusPlans(planFilters)
  const plans: SyllabusPlan[] = plansData ?? []

  const planBySs = useMemo(() => {
    const m = new Map<string, SyllabusPlan>()
    plans.forEach((p) => m.set(p.sectionSubjectId, p))
    return m
  }, [plans])

  const rows: SyllabusListRow[] = useMemo(
    () =>
      sectionSubjects.map((ss) => {
        const plan = planBySs.get(ss.id) || null
        return {
          ...ss,
          plan,
          planStatus: plan?.status || "none",
          coverage:
            plan?.coveragePercent == null ? "—" : `${plan.coveragePercent}%`,
          planUpdatedAt: plan?.updatedAt || null,
        }
      }),
    [sectionSubjects, planBySs]
  )

  const ayName =
    years.find((y) => y.id === resolvedAyId)?.name || activeYear?.name || ""

  const loading = ssLoading || plansLoading

  const columns = [
    { field: "subject", headerName: "Subject" },
    { field: "planStatus", headerName: "Plan" },
    { field: "coverage", headerName: "Coverage" },
    { field: "planUpdatedAt", headerName: "Updated" },
  ]

  const handleStartBlank = async (row: SyllabusListRow) => {
    if (!resolvedAyId) {
      toast.error("Select an academic year first.")
      return
    }
    setCreatingId(row.id)
    try {
      const res = await createPlan.mutateAsync({
        academicYearId: resolvedAyId,
        sectionSubjectId: row.id,
        title: planTitle(row, ayName) || undefined,
      })
      const planId = res.data?.id
      if (planId) router.push(`/syllabus/${planId}`)
    } catch {
      // toast in hook
    } finally {
      setCreatingId(null)
    }
  }

  const handleStartTemplate = (row: SyllabusListRow) => {
    setTemplateTarget(toTarget(row))
    setTemplateOpen(true)
  }

  return (
    <>
      <Breadcrumbs items={[{ label: "Syllabus" }]} />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-4"
      >
        <PageHeader
          title="Syllabus"
          description="Plan curriculum by section-subject. Copy structure from another saved section when creating a plan."
        />

        <Card>
          <CardContent className="px-4 py-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <div className="space-y-1.5">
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
                  }}
                  labels={{
                    courseId: "Course",
                    gradeId: "Grade",
                    sectionId: "Section",
                  }}
                  compact
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {!yearsLoading && years.length === 0 && (
          <Card>
            <CardContent className="px-4 py-4 text-sm text-muted-foreground">
              Create an academic year and activate it before planning syllabus. Students, fees, and timetables use that active year.
            </CardContent>
          </Card>
        )}

        <DynamicDataTable
          data={rows}
          apiColumns={columns}
          isLoading={loading}
          idField="id"
          searchPlaceholder="Search subjects..."
          renderCell={({
            row,
            field,
          }: {
            row: SyllabusListRow
            field: string
            value: unknown
          }) => {
            if (field === "subject") {
              return (
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500/20 to-indigo-500/10">
                    <BookOpenCheck className="h-4 w-4 text-indigo-600" />
                  </div>
                  <span className="font-medium">
                    {row.subject?.subjectName || "—"}
                  </span>
                </div>
              )
            }
            if (field === "planStatus") {
              if (!row.plan) return <Badge variant="secondary">No plan</Badge>
              if (row.plan.status === "published") {
                return <Badge>Published</Badge>
              }
              return <Badge variant="outline">Draft</Badge>
            }
            if (field === "coverage") {
              if (row.plan?.coveragePercent == null) {
                return <span className="text-muted-foreground">—</span>
              }
              return (
                <div className="flex min-w-[100px] items-center gap-2">
                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${row.plan.coveragePercent}%` }}
                    />
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {row.plan.coveragePercent}%
                  </span>
                </div>
              )
            }
            if (field === "planUpdatedAt") {
              return (
                <span className="text-sm text-muted-foreground">
                  {row.planUpdatedAt
                    ? format(new Date(row.planUpdatedAt), "MMM d, yyyy")
                    : "—"}
                </span>
              )
            }
            return undefined
          }}
          renderActions={(row: SyllabusListRow) => (
            <div
              className="flex items-center justify-end gap-1"
              onClick={(event) => event.stopPropagation()}
            >
              {!row.plan && canWrite ? (
                <Button
                  size="sm"
                  onClick={() => handleStartTemplate(row)}
                  disabled={creatingId === row.id || !resolvedAyId}
                >
                  {creatingId === row.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FilePlus2 className="h-4 w-4" />
                  )}
                  Create
                </Button>
              ) : null}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" disabled={creatingId === row.id}>
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {row.plan ? (
                    <DropdownMenuItem onClick={() => router.push(`/syllabus/${row.plan!.id}`)}>
                      <Eye className="h-4 w-4" />
                      Open plan
                    </DropdownMenuItem>
                  ) : canWrite ? (
                    <>
                      <DropdownMenuItem onClick={() => handleStartTemplate(row)}>
                        <Copy className="h-4 w-4" />
                        Copy from another section
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleStartBlank(row)}>
                        <FilePlus2 className="h-4 w-4" />
                        Start blank
                      </DropdownMenuItem>
                    </>
                  ) : (
                    <DropdownMenuItem disabled>No plan yet</DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        />
      </motion.div>

      {canWrite && resolvedAyId && (
        <CreateSyllabusPlanDialog
          open={templateOpen}
          onOpenChange={setTemplateOpen}
          academicYearId={resolvedAyId}
          academicYearName={ayName}
          target={templateTarget}
        />
      )}
    </>
  )
}
