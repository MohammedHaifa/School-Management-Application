"use client"

import { Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { motion } from "framer-motion"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { RecordPaymentForm } from "@/components/fees/record-payment-form"
import { Can } from "@/components/shared/can"

function RecordPaymentContent() {
  const searchParams = useSearchParams()
  const studentFeeId = searchParams.get("studentFeeId")

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Collect Fees", href: "/fee-payments" },
          { label: "Record Payment" },
        ]}
      />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Record Payment"
          description="Select the student and enter the amount collected at the counter."
        >
          <Button variant="outline" asChild>
            <Link href="/fee-payments">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to receipts
            </Link>
          </Button>
        </PageHeader>
        <Can
          permission="fee-payments:collect"
          fallback={<p className="text-sm text-muted-foreground">You do not have permission to collect fees.</p>}
        >
          <RecordPaymentForm studentFeeId={studentFeeId} />
        </Can>
      </motion.div>
    </>
  )
}

export default function RecordPaymentPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading payment form…</p>}>
      <RecordPaymentContent />
    </Suspense>
  )
}
