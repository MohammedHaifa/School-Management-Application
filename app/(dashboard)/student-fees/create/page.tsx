"use client"

import { Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { motion } from "framer-motion"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Can } from "@/components/shared/can"
import { CreateStudentFeeForm, type StudentFeePreset } from "@/components/fees/create-student-fee-form"

function CreateStudentFeeContent() {
  const searchParams = useSearchParams()
  const enrollmentId = searchParams.get("enrollmentId")
  const preset: StudentFeePreset | null = enrollmentId
    ? {
        enrollmentId,
        sectionId: searchParams.get("sectionId") || undefined,
        gradeId: searchParams.get("gradeId") || undefined,
        courseId: searchParams.get("courseId") || undefined,
        studentName: searchParams.get("studentName") || undefined,
        rollNumber: searchParams.get("rollNumber"),
        schoolTransportOptedIn: searchParams.get("schoolTransportOptedIn") === "1",
        hostelOptedIn: searchParams.get("hostelOptedIn") === "1",
      }
    : null

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Student Fees", href: "/student-fees" },
          { label: preset ? "Customize Fee" : "Add Student Fee" },
        ]}
      />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title={preset ? "Customize Student Fee" : "Add Student Fee"}
          description={
            preset
              ? "Create a custom fee record for this student from the section default."
              : "Assign a fee structure to a student."
          }
        >
          <Button variant="outline" asChild>
            <Link href="/student-fees">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to student fees
            </Link>
          </Button>
        </PageHeader>
        <Can
          permission="student-fees:write"
          fallback={<p className="text-sm text-muted-foreground">You do not have permission to add student fees.</p>}
        >
          <CreateStudentFeeForm preset={preset} />
        </Can>
      </motion.div>
    </>
  )
}

export default function CreateStudentFeePage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading fee form…</p>}>
      <CreateStudentFeeContent />
    </Suspense>
  )
}
