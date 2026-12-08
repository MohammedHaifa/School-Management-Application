"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import {
  Users,
  Plus,
  MoreHorizontal,
  Eye,
  Pencil,
  LayoutDashboard,
} from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { EmptyState } from "@/components/shared/empty-state"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useStudents } from "@/hooks/use-students"
import { toast } from "@/components/ui/sonner"
import { ViewStudentDialog } from "@/components/students/view-student-dialog"
import { Can } from "@/components/shared/can"
import { StudentSearch } from "@/components/shared/student-search"
import { staffStudentDashboardHref, type Student } from "@/lib/api/students"
import type { Enrollment } from "@/lib/api/enrollments"
import { cn } from "@/lib/utils"
import { ImageViewer } from "@/components/shared/image-viewer"

/** Default roster columns — grade/section are chosen in the filter above */
const STUDENTS_DEFAULT_VISIBLE_FIELDS = [
  "firstName",
  "admissionNumber",
  "gender",
  "fatherName",
]

export default function StudentsPage() {
  // Page entry is enforced by PagePermissionGate (layout) via students:read
  const router = useRouter()

  const [isViewOpen, setIsViewOpen] = useState(false)
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null)

  const [courseId, setCourseId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")

  const listFilters = useMemo(() => {
    if (sectionId) return { sectionId }
    if (gradeId) return { gradeId }
    if (courseId) return { courseId }
    return undefined
  }, [sectionId, gradeId, courseId])

  const { data, isLoading } = useStudents(listFilters, { enabled: !!listFilters })

  const students = Array.isArray(data?.rows) ? data.rows : []
  const apiColumns = Array.isArray(data?.columns) ? data.columns : []

  const handleView = (student: Student) => {
    setSelectedStudent(student)
    setIsViewOpen(true)
  }

  const handleEdit = (student: Student) => {
    router.push(`/students/${student.id}/edit`)
  }

  /** #15 — open shared Student Dashboard with staff chrome */
  const handleOpenDashboard = (student: Student) => {
    const href = staffStudentDashboardHref(student.enrollmentId)
    if (!href) {
      toast.error("No active enrollment", {
        description: "This student has no enrollment for the current academic year.",
      })
      return
    }
    router.push(href)
  }

  const handleSearchSelect = (enrollment: Enrollment | null) => {
    if (!enrollment) return
    const href = staffStudentDashboardHref(enrollment.id)
    if (!href) {
      toast.error("No active enrollment", {
        description: "This student has no enrollment for the current academic year.",
      })
      return
    }
    router.push(href)
  }

  const renderCell = ({ row, field }: { row: Student; field: string; value: unknown }) => {
    switch (field) {
      case "firstName": {
        const canOpenDashboard = Boolean(row.enrollmentId)
        const photoUrl = row.studentPassportPhoto?.trim() || null
        const fullName = [row.firstName, row.middleName, row.lastName]
          .filter(Boolean)
          .join(" ")

        return (
          <div className="flex items-center gap-3">
            <StudentAvatar url={photoUrl} name={fullName} />
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => handleOpenDashboard(row)}
                className={cn(
                  "font-medium text-foreground truncate text-left block max-w-full",
                  "hover:text-primary hover:underline underline-offset-2 transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm",
                  !canOpenDashboard && "cursor-default hover:no-underline hover:text-foreground"
                )}
                title={
                  canOpenDashboard
                    ? "Open Student Dashboard"
                    : "No active enrollment for dashboard"
                }
              >
                {fullName}
              </button>
            </div>
          </div>
        )
      }

      case "admissionNumber":
        return (
          <span className="font-medium tabular-nums text-foreground">
            {row.admissionNumber?.trim() ? row.admissionNumber : "—"}
          </span>
        )

      case "grade.name":
        return (
          <span className="text-foreground">
            {row.grade?.name ?? "—"}
          </span>
        )

      case "section.name":
        return (
          <span className="text-foreground">
            {row.section?.name ?? "—"}
          </span>
        )

      case "gender":
        return (
          <Badge variant={row.gender === "Male" ? "default" : "secondary"} className="capitalize">
            {row.gender}
          </Badge>
        )

      case "bloodGroup":
        return row.bloodGroup ? <Badge variant="outline">{row.bloodGroup}</Badge> : undefined

      default:
        return undefined
    }
  }

  const renderActions = (row: Student) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <MoreHorizontal className="h-4 w-4" />
          <span className="sr-only">Open menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => handleOpenDashboard(row)}
          disabled={!row.enrollmentId}
        >
          <LayoutDashboard className="mr-2 h-4 w-4" />
          Student Dashboard
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleView(row)}>
          <Eye className="mr-2 h-4 w-4" />
          View Details
        </DropdownMenuItem>
        <Can permission="students:edit">
          <DropdownMenuItem onClick={() => handleEdit(row)}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit
          </DropdownMenuItem>
        </Can>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  // Use columns from API if available, otherwise fallback to default roster
  const displayColumns = (apiColumns.length > 0 ? apiColumns : [
    { field: "firstName", headerName: "Student Name" },
    { field: "admissionNumber", headerName: "Enrollment No." },
    { field: "gender", headerName: "Gender" },
    { field: "fatherName", headerName: "Father's Name" },
  ]).map((column) =>
    column.field === "admissionNumber"
      ? { ...column, headerName: "Enrollment No." }
      : column,
  )

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <PageHeader title="Students" description="Manage student records and information">
        <Can permission="students:write">
          <Button onClick={() => router.push("/students/create")}>
            <Plus className="mr-2 h-4 w-4" />
            Add Student
          </Button>
        </Can>
      </PageHeader>

      <div className="relative z-20 overflow-visible rounded-2xl border border-primary/15 bg-gradient-to-br from-indigo-50/90 via-sky-50/70 to-violet-50/80 p-5 shadow-sm sm:p-6 dark:from-indigo-950/35 dark:via-slate-900/40 dark:to-violet-950/25">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-0 h-1 rounded-t-2xl bg-gradient-to-r from-indigo-400/70 via-sky-400/60 to-violet-400/70" />
        <p className="text-xs font-semibold tracking-wide text-primary uppercase">Jump to insights</p>
        <h2 className="mt-1 text-lg font-semibold tracking-tight sm:text-xl">Find a student</h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">
          Search by name or admission number. Opening a result shows exams, attendance, and marks.
        </p>
        <StudentSearch
          variant="hero"
          scope="school"
          persistSelection={false}
          label=""
          placeholder="Search name or admission number…"
          extraFilters={{ limit: "10" }}
          onSelect={handleSearchSelect}
        />
      </div>

      <Card>
        <CardContent className="px-4 py-4">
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
        </CardContent>
      </Card>

      {!sectionId ? (
        <EmptyState
          icon={Users}
          title="Choose a section"
          description="Pick course, grade, and section to see that class roster."
        />
      ) : !isLoading && students.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students in this section"
          description="Add a student to this section, or pick a different class."
          action={{
            label: "Add Student",
            onClick: () => router.push("/students/create"),
          }}
        />
      ) : (
        <DynamicDataTable<Record<string, unknown>>
          data={students as unknown as Record<string, unknown>[]}
          apiColumns={displayColumns}
          renderCell={renderCell as any}
          renderActions={renderActions as any}
          isLoading={isLoading}
          searchPlaceholder="Search this section..."
          idField="id"
          defaultVisibleFields={STUDENTS_DEFAULT_VISIBLE_FIELDS}
        />
      )}

      <ViewStudentDialog open={isViewOpen} onOpenChange={setIsViewOpen} student={selectedStudent} />
    </motion.div>
  )
}

/** Avatar in the student name cell: photo when URL exists, else icon fallback */
function StudentAvatar({ url, name }: { url: string | null; name: string }) {
  const [viewerOpen, setViewerOpen] = useState(false)
  const [imgFailed, setImgFailed] = useState(false)

  if (url && !imgFailed) {
    return (
      <>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            setViewerOpen(true)
          }}
          className="flex h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-border/60 bg-primary/10 hover:opacity-90 transition-opacity"
          aria-label={`View photo of ${name}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt=""
            className="h-full w-full object-cover"
            onError={() => setImgFailed(true)}
          />
        </button>
        <ImageViewer
          isOpen={viewerOpen}
          imageUrl={url}
          onClose={() => setViewerOpen(false)}
        />
      </>
    )
  }

  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 shrink-0">
      <Users className="h-5 w-5 text-primary" />
    </div>
  )
}
