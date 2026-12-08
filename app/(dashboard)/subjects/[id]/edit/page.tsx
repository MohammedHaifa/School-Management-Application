"use client"

import { useMemo } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { SubjectForm } from "@/components/subjects/subject-form"
import { useSubject } from "@/hooks/use-subjects"
import { motion } from "framer-motion"
import type { Subject } from "@/lib/api/subjects"

const editCrumbs = [
  { label: "Subjects", href: "/subjects" },
  { label: "Edit Subject" },
]

export default function EditSubjectPage() {
  const router = useRouter()
  const params = useParams()
  const subjectId = String(params.id || "")
  const { data, isLoading, isError } = useSubject(subjectId)

  const subject = useMemo<Subject | null>(() => {
    if ((data as Subject | undefined)?.id) return data as Subject
    return (data as { data?: Subject } | undefined)?.data ?? null
  }, [data])

  const goToSubjects = () => router.push("/subjects")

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

  if (isError || !subject?.id) {
    return (
      <div className="space-y-6">
        <Breadcrumbs items={editCrumbs} />
        <div className="flex min-h-[400px] flex-col items-center justify-center gap-3">
          <p className="text-muted-foreground">Subject not found.</p>
          <Button variant="outline" asChild>
            <Link href="/subjects">Back to Subjects</Link>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs items={editCrumbs} />
      <PageHeader title="Edit Subject" description="Update subject information">
        <Button variant="outline" onClick={goToSubjects}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Subjects
        </Button>
      </PageHeader>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <SubjectForm mode="edit" subject={subject} onSuccess={goToSubjects} onCancel={goToSubjects} />
      </motion.div>
    </div>
  )
}
