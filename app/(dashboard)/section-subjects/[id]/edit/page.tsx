"use client"

import { useParams } from "next/navigation"
import Link from "next/link"
import { motion } from "framer-motion"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"
import { SectionSubjectForm } from "@/components/section-subjects/section-subjects-form"
import { useSectionSubjects } from "@/hooks/use-section-subjects"
import type { SectionSubject } from "@/lib/api/section-subjects"

const editCrumbs = [
  { label: "Staff & Curriculum", href: "/staff-curriculum" },
  { label: "Section Subjects", href: "/section-subjects" },
  { label: "Edit Subjects" },
]

export default function EditSectionSubjectPage() {
  const params = useParams()
  const sectionId = String(params.id || "")

  const { data: rows, isLoading } = useSectionSubjects(
    sectionId ? { sectionId } : undefined,
    { enabled: !!sectionId },
  )

  const assignments = (Array.isArray(rows) ? rows : []) as SectionSubject[]
  const primary = assignments[0] || null
  const sectionName = primary?.section?.sectionName || "Section"
  const gradeName = primary?.section?.grade?.gradeName || ""

  return (
    <>
      <Breadcrumbs items={editCrumbs} />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Edit Section Subjects"
          description={`Update subjects for ${gradeName ? `${gradeName} — ` : ""}${sectionName}`}
        />

        {isLoading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : !primary ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center gap-3">
            <p className="text-muted-foreground">No subjects are assigned to this section yet.</p>
            <Button variant="outline" asChild>
              <Link href="/section-subjects">Back to Section Subjects</Link>
            </Button>
          </div>
        ) : (
          <SectionSubjectForm mode="edit" assignments={assignments} />
        )}
      </motion.div>
    </>
  )
}