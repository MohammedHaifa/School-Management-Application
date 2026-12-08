"use client"

import { useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { SubjectForm } from "@/components/subjects/subject-form"
import { motion } from "framer-motion"

export default function CreateSubjectPage() {
  const router = useRouter()

  const goToSubjects = () => router.push("/subjects")

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Subjects", href: "/subjects" },
          { label: "Add Subject" },
        ]}
      />
      <PageHeader title="Add New Subject" description="Create a new subject for your institution">
        <Button variant="outline" onClick={goToSubjects}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Subjects
        </Button>
      </PageHeader>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <SubjectForm mode="create" onSuccess={goToSubjects} onCancel={goToSubjects} />
      </motion.div>
    </div>
  )
}
