"use client"

import { PageHeader } from "@/components/shared/page-header"
import { WalkthroughRequestsTable } from "@/components/dashboard/walkthrough-requests-table"

export default function WalkthroughsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Walkthrough requests"
        description="Schools that asked for a walkthrough from the EduX public page."
      />
      <WalkthroughRequestsTable />
    </div>
  )
}
