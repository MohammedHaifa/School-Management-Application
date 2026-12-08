"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Building2, Handshake, Plus } from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { DynamicDataTable, type ApiColumn } from "@/components/shared/dynamic-data-table"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { MultiSelect } from "@/components/ui/multi-select"
import { AddReferralUserDialog } from "@/components/referrals/add-referral-user-dialog"
import { useReferrals, useSetTenantReferrers } from "@/hooks/use-referrals"
import type { ReferralRow, ReferralUser } from "@/lib/api/referrals"

const columns: ApiColumn[] = [
  { field: "schoolName", headerName: "Tenant" },
  { field: "referrers", headerName: "Referred by" },
]

export default function ReferralsPage() {
  const router = useRouter()
  const [isAddOpen, setIsAddOpen] = useState(false)
  const { data, isLoading } = useReferrals()
  const setReferrers = useSetTenantReferrers()

  const rows = data?.rows || []
  const users = data?.users || []
  const userOptions = users.map((user: ReferralUser) => ({
    value: user.id,
    label: `${user.name} · ${user.phone}`,
  }))

  const savingTenantId = setReferrers.isPending ? setReferrers.variables?.tenantId : null

  const renderCell = ({ row, field }: { row: ReferralRow; field: string; value: unknown }) => {
    switch (field) {
      case "schoolName":
        return (
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              {row.logo ? (
                <img src={row.logo} alt={row.schoolName} className="h-10 w-10 rounded-lg object-cover" />
              ) : (
                <Building2 className="h-5 w-5 text-primary" />
              )}
            </div>
            <div className="min-w-0">
              <Link href={`/tenants/${row.tenantId}`} className="block truncate font-medium text-foreground hover:underline">
                {row.schoolName}
              </Link>
              <p className="truncate text-sm text-muted-foreground">{row.city || "—"}</p>
            </div>
          </div>
        )
      case "referrers":
        return (
          <div className="min-w-[280px] max-w-xl">
            <MultiSelect
              options={userOptions}
              selected={row.referralUserIds}
              onChange={(referralUserIds) => {
                setReferrers.mutate({ tenantId: row.tenantId, referralUserIds })
              }}
              placeholder={users.length ? "Select referral users" : "Add a referral user first"}
              emptyText="No matching referral users"
              disabled={savingTenantId === row.tenantId}
            />
          </div>
        )
      default:
        return undefined
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <PageHeader
        title="Referrals"
        description="Track who referred each school. Referral people are a company directory — they are not created during tenant onboarding."
      >
        <Button onClick={() => setIsAddOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add referral user
        </Button>
      </PageHeader>

      {!isLoading && rows.length === 0 ? (
        <EmptyState
          icon={Handshake}
          title="No tenants yet"
          description="Create a school first, then come back here to record who referred it."
          action={{ label: "Go to Tenants", onClick: () => router.push("/tenants") }}
        />
      ) : (
        <DynamicDataTable
          data={rows}
          apiColumns={columns}
          renderCell={renderCell}
          isLoading={isLoading}
          searchPlaceholder="Search tenants or referrers..."
          idField="tenantId"
        />
      )}

      <AddReferralUserDialog open={isAddOpen} onOpenChange={setIsAddOpen} />
    </motion.div>
  )
}
