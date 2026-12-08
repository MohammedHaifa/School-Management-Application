"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { BookOpen, Eye, Pencil, Trash2, Plus, MoreVertical } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useSubjects, useDeleteSubject } from "@/hooks/use-subjects"
import { ViewSubjectDialog } from "@/components/subjects/view-subject-dialog"
import { DeleteSubjectDialog } from "@/components/subjects/delete-subject-dialog"
import { format } from "date-fns"
import { toast } from "@/components/ui/sonner"
import type { Subject } from "@/lib/api/subjects"

export default function SubjectsPage() {
  const router = useRouter()
  const { data: subjectsData, isLoading } = useSubjects()
  const deleteSubject = useDeleteSubject()

  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null)

  const handleView = (subject: Subject) => {
    setSelectedSubject(subject)
    setViewDialogOpen(true)
  }

  const handleEdit = (subject: Subject) => {
    router.push(`/subjects/${subject.id}/edit`)
  }

  const handleDelete = (subject: Subject) => {
    setSelectedSubject(subject)
    setDeleteDialogOpen(true)
  }

  const handleBulkDelete = async (selectedIds: string[]) => {
    try {
      await Promise.all(selectedIds.map((id) => deleteSubject.mutateAsync(id)))
      toast.success(`Successfully deleted ${selectedIds.length} subject(s)`)
    } catch (error) {
      toast.error("Failed to delete some subjects")
    }
  }

  // Default columns matching API response
  const defaultColumns = [
    { field: "subjectName", headerName: "Subject Name" },
    { field: "courseName", headerName: "Course" },
    { field: "isCommon", headerName: "Availability" },
    { field: "createdAt", headerName: "Created At" },
    { field: "updatedAt", headerName: "Updated At" },
  ]

  const subjects = subjectsData || []

  return (
    <>
      <Breadcrumbs items={[{ label: "Subjects" }]} />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Subjects"
          description="Add a course first, then add subjects for that course. Grades and sections use these subjects."
        >
          <Button asChild>
            <Link href="/subjects/create">
              <Plus className="mr-2 h-4 w-4" />
              Add Subject
            </Link>
          </Button>
        </PageHeader>

        <DynamicDataTable
          data={subjects}
          apiColumns={defaultColumns}
          isLoading={isLoading}
          onBulkDelete={handleBulkDelete}
          idField="id"
          renderCell={(row: Subject, field: string) => {
            if (field === "subjectName") {
              return (
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10">
                    <BookOpen className="h-4 w-4 text-primary" />
                  </div>
                  <span className="font-medium">{row.subjectName}</span>
                </div>
              )
            }

            if (field === "courseName") {
              return <span className="font-medium text-muted-foreground">{row.courseName || "N/A"}</span>
            }

            if (field === "isCommon") {
              return (
                <Badge variant={row.isCommon ? "default" : "secondary"}>{row.isCommon ? "Common" : "Specific"}</Badge>
              )
            }

            if (field === "createdAt" || field === "updatedAt") {
              const value = row[field]
              const date = value ? new Date(value) : null
              return (
                <span className="text-sm text-muted-foreground">
                  {date && !Number.isNaN(date.getTime()) ? format(date, "MMM d, yyyy h:mm a") : "—"}
                </span>
              )
            }

            return undefined
          }}
          renderActions={(row: Subject) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleView(row)}>
                  <Eye className="mr-2 h-4 w-4" />
                  View Details
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleEdit(row)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleDelete(row)} className="text-destructive focus:text-destructive">
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />
      </motion.div>

      <ViewSubjectDialog open={viewDialogOpen} onOpenChange={setViewDialogOpen} subject={selectedSubject} />
      <DeleteSubjectDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen} subject={selectedSubject} />
    </>
  )
}
