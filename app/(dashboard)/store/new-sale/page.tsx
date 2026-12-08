"use client"

import { motion } from "framer-motion"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { DistributePage } from "@/components/store/distribute-page"

export default function StoreNewSalePage() {
  return (
    <>
      <Breadcrumbs items={[{ label: "Store", href: "/store" }, { label: "New Sale" }]} />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="New Sale"
          description="Add items to the cart and take payment. The store operator completes the sale here."
        />
        <DistributePage />
      </motion.div>
    </>
  )
}
