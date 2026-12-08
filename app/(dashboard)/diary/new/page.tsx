"use client"

import { Suspense, useMemo } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { motion } from "framer-motion"
import { ArrowLeft, Loader2 } from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { DiaryEntryForm } from "@/components/diary/diary-entry-form"
import { useAcademicYears, useActiveAcademicYear } from "@/hooks/use-academic-years"
import { usePermission, usePermissionsLoaded } from "@/hooks/use-permission"
import { ForbiddenPage } from "@/components/shared/forbidden-page"
import type { AcademicYear } from "@/lib/api/academic-years"

function NewDiaryEntryPageInner() {
  const router = useRouter()
  const search = useSearchParams()
  const canWrite = usePermission("diary:write")
  const permsLoaded = usePermissionsLoaded()
  const { data: yearsRes } = useAcademicYears()
  const { data: activeRes } = useActiveAcademicYear()
  const years: AcademicYear[] = yearsRes?.data?.rows || yearsRes?.data || []
  const activeYear = activeRes?.data

  const academicYearId =
    search.get("academicYearId") || activeYear?.id || years[0]?.id || ""
  const selectedYear = years.find((y) => y.id === academicYearId) || activeYear
  const defaults = useMemo(
    () => ({
      courseId: search.get("courseId") || undefined,
      gradeId: search.get("gradeId") || undefined,
      sectionId: search.get("sectionId") || undefined,
      entryDate: search.get("entryDate") || undefined,
      subjectId: search.get("subjectId") || undefined,
      unitIds: search.getAll("unitId").filter(Boolean),
      topicIds: search.getAll("topicId").filter(Boolean),
    }),
    [search]
  )

  if (!permsLoaded) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }
  if (!canWrite) return <ForbiddenPage />

  const goBack = () => router.push("/diary")

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Student Diary", href: "/diary" },
          { label: "New entry" },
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
            title="New diary entry"
            description="Log homework or classwork and tag the syllabus chapters taught today."
          />
        </div>
        <DiaryEntryForm
          academicYearId={academicYearId}
          academicYearName={selectedYear?.name}
          academicYearStart={selectedYear?.startDate ? String(selectedYear.startDate).slice(0, 10) : undefined}
          academicYearEnd={selectedYear?.endDate ? String(selectedYear.endDate).slice(0, 10) : undefined}
          defaults={defaults}
          onSaved={goBack}
          onCancel={goBack}
        />
      </motion.div>
    </>
  )
}

export default function NewDiaryEntryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <NewDiaryEntryPageInner />
    </Suspense>
  )
}
