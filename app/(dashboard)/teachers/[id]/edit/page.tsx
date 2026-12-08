"use client"

import { Suspense } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { StaffWizardPage } from "@/components/teachers/staff-wizard-page"
import { useTeacher } from "@/hooks/use-teachers"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import type { Teacher } from "@/lib/api/teachers"
import type { ApiResponse } from "@/lib/api/types"

const staffEditCrumbs = [
  { label: "Staff & Curriculum", href: "/staff-curriculum" },
  { label: "Staff", href: "/teachers" },
  { label: "Edit Staff" },
]

export default function EditStaffPage() {
  const params = useParams()
  const teacherId = params.id as string
  // Full staff record for wizard binding (includes nested relations from API)
  const { data: response, isLoading } = useTeacher(teacherId)

  const teacher: Teacher | null =
    (response as ApiResponse<Teacher> | undefined)?.data ?? null

  // A failed refresh must not replace a staff record that already loaded.
  if (!teacher?.id && isLoading) {
    return (
      <div className="space-y-6">
        <Breadcrumbs items={staffEditCrumbs} />
        <div className="flex min-h-[400px] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    )
  }

  if (!teacher?.id) {
    return (
      <div className="space-y-6">
        <Breadcrumbs items={staffEditCrumbs} />
        <div className="flex min-h-[400px] flex-col items-center justify-center gap-3">
          <p className="text-muted-foreground">Staff member not found.</p>
          <Button variant="outline" asChild>
            <Link href="/teachers">Back to Staff</Link>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading staff form…</p>}>
      <StaffWizardPage teacherToEdit={teacher} />
    </Suspense>
  )
}
