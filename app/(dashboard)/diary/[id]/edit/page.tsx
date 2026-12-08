"use client"

import { use } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { ArrowLeft, Loader2 } from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { DiaryEntryForm } from "@/components/diary/diary-entry-form"
import { useDiaryEntry } from "@/hooks/use-diary"
import { usePermission, usePermissionsLoaded } from "@/hooks/use-permission"
import { ForbiddenPage } from "@/components/shared/forbidden-page"

export default function EditDiaryEntryPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const router = useRouter()
  const canWrite = usePermission("diary:write")
  const permsLoaded = usePermissionsLoaded()
  const { data: entry, isLoading, isError } = useDiaryEntry(id)

  const goBack = () => router.push("/diary")

  if (!permsLoaded) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }
  if (!canWrite) return <ForbiddenPage />

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Student Diary", href: "/diary" },
          { label: "Edit entry" },
        ]}
      />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6"
      >
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" onClick={goBack} className="mt-0.5">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <PageHeader
            title="Edit diary entry"
            description="Update the note, syllabus tags, or publish state."
          />
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : isError || !entry ? (
          <div className="text-sm text-muted-foreground space-y-3">
            <p>This diary entry could not be found.</p>
            <Button variant="outline" onClick={goBack}>
              Back to diary
            </Button>
          </div>
        ) : (
          <DiaryEntryForm
            academicYearId={entry.academicYearId}
            academicYearName={entry.academicYear?.name}
            academicYearStart={entry.academicYear?.startDate ? String(entry.academicYear.startDate).slice(0, 10) : undefined}
            academicYearEnd={entry.academicYear?.endDate ? String(entry.academicYear.endDate).slice(0, 10) : undefined}
            entry={entry}
            onSaved={goBack}
            onCancel={goBack}
          />
        )}
      </motion.div>
    </>
  )
}
