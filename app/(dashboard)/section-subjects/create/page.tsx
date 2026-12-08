"use client"

import { motion } from "framer-motion"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { SectionSubjectForm } from "@/components/section-subjects/section-subjects-form"

export default function CreateSectionSubjectPage() {
  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Staff & Curriculum", href: "/staff-curriculum" },
          { label: "Section Subjects", href: "/section-subjects" },
          { label: "Assign Subjects" },
        ]}
      />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Assign Subjects to Section"
          description="Select a course, grade, and section, then choose one or more subjects to assign"
        />
        <SectionSubjectForm mode="create" />
      </motion.div>
    </>
  )
}