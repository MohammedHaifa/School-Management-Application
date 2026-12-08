"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { BookMarked, BookOpen, Eye, Trash2, Plus, MoreVertical, Pencil } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useSectionSubjects, useDeleteSectionSubject } from "@/hooks/use-section-subjects"
import { ViewSectionSubjectDialog } from "@/components/section-subjects/view-section-subject-dialog"
import { DeleteSectionSubjectDialog } from "@/components/section-subjects/delete-section-subject-dialog"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { toast } from "@/components/ui/sonner"
import type { SectionSubject } from "@/lib/api/section-subjects"

/** One table row = one section with all its subject assignments */
interface SectionSubjectGroup {
  id: string
  sectionId: string
  sectionName: string
  gradeName: string
  subjects: Array<{
    id: string
    name: string
    isElective: boolean
  }>
  subjectCount: number
  coreCount: number
  electiveCount: number
  assignments: SectionSubject[]
}

function groupBySection(rows: SectionSubject[]): SectionSubjectGroup[] {
  const map = new Map<string, SectionSubjectGroup>()

  for (const row of rows) {
    const sectionId = row.sectionId || row.section?.id
    if (!sectionId) continue

    const existing = map.get(sectionId)
    const subjectName = row.subject?.subjectName || "—"
    const subjectEntry = {
      id: row.id,
      name: subjectName,
      isElective: Boolean(row.isElective),
    }

    if (existing) {
      // Avoid duplicate assignment ids
      if (!existing.assignments.some((a) => a.id === row.id)) {
        existing.assignments.push(row)
        existing.subjects.push(subjectEntry)
        existing.subjectCount += 1
        if (row.isElective) existing.electiveCount += 1
        else existing.coreCount += 1
      }
    } else {
      map.set(sectionId, {
        id: sectionId,
        sectionId,
        sectionName: row.section?.sectionName || "—",
        gradeName: row.section?.grade?.gradeName || "—",
        subjects: [subjectEntry],
        subjectCount: 1,
        coreCount: row.isElective ? 0 : 1,
        electiveCount: row.isElective ? 1 : 0,
        assignments: [row],
      })
    }
  }

  return Array.from(map.values())
    .map((group) => ({
      ...group,
      subjects: [...group.subjects].sort((a, b) => a.name.localeCompare(b.name)),
      assignments: [...group.assignments].sort((a, b) =>
        (a.subject?.subjectName || "").localeCompare(b.subject?.subjectName || ""),
      ),
    }))
    .sort((a, b) => {
      const gradeCmp = a.gradeName.localeCompare(b.gradeName)
      if (gradeCmp !== 0) return gradeCmp
      return a.sectionName.localeCompare(b.sectionName)
    })
}

export default function SectionSubjectsPage() {
  const router = useRouter()
  const [courseId, setCourseId] = useState<string>("")
  const [gradeId, setGradeId] = useState<string>("")

  const filters = useMemo(() => {
    const f: Record<string, string> = {}
    if (courseId) f.courseId = courseId
    if (gradeId) f.gradeId = gradeId
    return f
  }, [courseId, gradeId])

  const { data: sectionSubjectsData, isLoading } = useSectionSubjects(
    Object.keys(filters).length > 0 ? filters : undefined,
  )
  const deleteSectionSubject = useDeleteSectionSubject()

  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedGroup, setSelectedGroup] = useState<SectionSubjectGroup | null>(null)

  const sectionSubjects = sectionSubjectsData || []
  const sectionRows = useMemo(() => groupBySection(sectionSubjects), [sectionSubjects])

  const handleView = (row: SectionSubjectGroup) => {
    setSelectedGroup(row)
    setViewDialogOpen(true)
  }

  const handleEdit = (row: SectionSubjectGroup) => {
    router.push(`/section-subjects/${row.sectionId}/edit`)
  }

  const handleAddSubjects = () => {
    router.push("/section-subjects/create")
  }

  const handleDelete = (row: SectionSubjectGroup) => {
    setSelectedGroup(row)
    setDeleteDialogOpen(true)
  }

  const handleConfirmDeleteGroup = async () => {
    if (!selectedGroup?.assignments.length) return
    try {
      await Promise.all(selectedGroup.assignments.map((a) => deleteSectionSubject.mutateAsync(a.id)))
      toast.success(
        `Removed ${selectedGroup.assignments.length} subject(s) from ${selectedGroup.sectionName}`,
      )
      setDeleteDialogOpen(false)
      setSelectedGroup(null)
    } catch {
      toast.error("Failed to delete some section subjects")
    }
  }

  const handleBulkDelete = async (selectedRows: SectionSubjectGroup[]) => {
    try {
      const ids = selectedRows.flatMap((row) => row.assignments.map((a) => a.id))
      await Promise.all(ids.map((id) => deleteSectionSubject.mutateAsync(id)))
      toast.success(`Successfully deleted subjects for ${selectedRows.length} section(s)`)
    } catch {
      toast.error("Failed to delete some section subjects")
    }
  }

  const handleFilterChange = (values: { courseId?: string; gradeId?: string }) => {
    setCourseId(values.courseId || "")
    setGradeId(values.gradeId || "")
  }

  const defaultColumns = [
    { field: "sectionName", headerName: "Section" },
    { field: "gradeName", headerName: "Grade" },
    { field: "subjects", headerName: "Subjects" },
    { field: "subjectCount", headerName: "Count" },
    { field: "typeSummary", headerName: "Type" },
  ]

  const renderCell = ({
    row,
    field,
  }: {
    row: SectionSubjectGroup
    field: string
    value: unknown
  }) => {
    if (field === "sectionName") {
      return (
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500/20 to-amber-500/10">
            <BookMarked className="h-4 w-4 text-amber-600" />
          </div>
          <span className="font-medium">{row.sectionName}</span>
        </div>
      )
    }

    if (field === "gradeName") {
      return <span className="text-muted-foreground">{row.gradeName}</span>
    }

    if (field === "subjects") {
      return (
        <div className="flex max-w-xl flex-wrap gap-1">
          {row.subjects.length > 0 ? (
            row.subjects.map((subject) => (
              <Badge
                key={subject.id}
                variant={subject.isElective ? "secondary" : "outline"}
                className="text-xs"
                title={subject.isElective ? "Elective" : "Core"}
              >
                <BookOpen className="mr-1 h-3 w-3" />
                {subject.name}
                {subject.isElective && (
                  <span className="ml-1 text-[10px] opacity-70">· E</span>
                )}
              </Badge>
            ))
          ) : (
            <span className="text-sm text-muted-foreground">No subjects</span>
          )}
        </div>
      )
    }

    if (field === "subjectCount") {
      return <span className="font-medium">{row.subjectCount}</span>
    }

    if (field === "typeSummary") {
      return (
        <div className="flex flex-wrap gap-1">
          {row.coreCount > 0 && (
            <Badge variant="default" className="text-xs">
              {row.coreCount} core
            </Badge>
          )}
          {row.electiveCount > 0 && (
            <Badge variant="secondary" className="text-xs">
              {row.electiveCount} elective
            </Badge>
          )}
          {row.coreCount === 0 && row.electiveCount === 0 && (
            <span className="text-sm text-muted-foreground">—</span>
          )}
        </div>
      )
    }

    return undefined
  }

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Staff & Curriculum", href: "/staff-curriculum" },
          { label: "Section Subjects" },
        ]}
      />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Section Subjects"
          description="Subjects assigned to each section — grouped by section so you can see the full subject list at a glance"
        >
          <Button onClick={handleAddSubjects}>
            <Plus className="mr-2 h-4 w-4" />
            Assign Subject
          </Button>
        </PageHeader>

        <Card>
          <CardContent className="pt-6">
            <HierarchicalFilter
              filters={["courses", "grades"]}
              onChange={handleFilterChange}
              labels={{
                courseId: "Course",
                gradeId: "Grade",
              }}
              compact
            />
          </CardContent>
        </Card>

        <DynamicDataTable
          data={sectionRows}
          apiColumns={defaultColumns}
          isLoading={isLoading}
          onBulkDelete={handleBulkDelete}
          idField="id"
          searchPlaceholder="Search by section, grade, or subject..."
          renderCell={renderCell}
          renderActions={(row: SectionSubjectGroup) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleView(row)}>
                  <Eye className="mr-2 h-4 w-4" />
                  View subjects
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleEdit(row)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit subjects
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push(`/section-subjects/${row.sectionId}/edit`)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Assign more subjects
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => handleDelete(row)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Remove all subjects
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />
      </motion.div>

      <ViewSectionSubjectDialog
        open={viewDialogOpen}
        onOpenChange={setViewDialogOpen}
        assignments={selectedGroup?.assignments ?? null}
        sectionName={selectedGroup?.sectionName}
        gradeName={selectedGroup?.gradeName}
        onEditAssignment={() => {
          // Navigate to the dedicated edit page for this section
          setViewDialogOpen(false)
          if (selectedGroup?.sectionId) {
            router.push(`/section-subjects/${selectedGroup.sectionId}/edit`)
          }
        }}
        onDeleteAssignment={async (assignment) => {
          try {
            await deleteSectionSubject.mutateAsync(assignment.id)
            toast.success(`Removed ${assignment.subject?.subjectName || "subject"}`)
            setSelectedGroup((prev) => {
              if (!prev) return null
              const assignments = prev.assignments.filter((a) => a.id !== assignment.id)
              if (assignments.length === 0) {
                setViewDialogOpen(false)
                return null
              }
              const subjects = prev.subjects.filter((s) => s.id !== assignment.id)
              return {
                ...prev,
                assignments,
                subjects,
                subjectCount: assignments.length,
                coreCount: assignments.filter((a) => !a.isElective).length,
                electiveCount: assignments.filter((a) => a.isElective).length,
              }
            })
          } catch {
            toast.error("Failed to remove subject")
          }
        }}
      />
      <DeleteSectionSubjectDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        assignments={selectedGroup?.assignments ?? null}
        sectionName={selectedGroup?.sectionName}
        gradeName={selectedGroup?.gradeName}
        onConfirm={handleConfirmDeleteGroup}
      />
    </>
  )
}
