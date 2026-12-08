"use client"

import { useMemo } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { StudentWizardPage } from "@/components/students/create-student-wizard"
import { useStudent } from "@/hooks/use-students"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import type { Student } from "@/lib/api/students"

const editCrumbs = [
  { label: "Students", href: "/students" },
  { label: "Edit Student" },
]

export default function EditStudentPage() {
  const params = useParams()
  const studentId = String(params.id || "")
  const { data, isLoading, isError } = useStudent(studentId)

  const student = useMemo<Student | null>(() => {
    if ((data as Student | undefined)?.id) return data as Student
    return (data as { data?: Student } | undefined)?.data ?? null
  }, [data])

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Breadcrumbs items={editCrumbs} />
        <div className="flex min-h-[400px] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    )
  }

  if (isError || !student?.id) {
    return (
      <div className="space-y-6">
        <Breadcrumbs items={editCrumbs} />
        <div className="flex min-h-[400px] flex-col items-center justify-center gap-3">
          <p className="text-muted-foreground">Student not found.</p>
          <Button variant="outline" asChild>
            <Link href="/students">Back to Students</Link>
          </Button>
        </div>
      </div>
    )
  }

  return <StudentWizardPage studentToEdit={student} />
}
