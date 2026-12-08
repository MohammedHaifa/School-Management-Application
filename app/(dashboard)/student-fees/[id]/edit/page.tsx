"use client"

import { useParams } from "next/navigation"
import { motion } from "framer-motion"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Can } from "@/components/shared/can"
import { EditStudentFeeForm } from "@/components/fees/edit-student-fee-form"

export default function EditStudentFeePage() {
  const params = useParams()
  const id = String(params.id || "")

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Student Fees", href: "/student-fees" },
          { label: "Edit Student Fee" },
        ]}
      />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader title="Edit Student Fee" description="Update fee amounts and discount for this student.">
          <Button variant="outline" asChild>
            <Link href="/student-fees">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to student fees
            </Link>
          </Button>
        </PageHeader>
        <Can
          permission="student-fees:write"
          fallback={<p className="text-sm text-muted-foreground">You do not have permission to edit student fees.</p>}
        >
          <EditStudentFeeForm studentFeeId={id} />
        </Can>
      </motion.div>
    </>
  )
}
