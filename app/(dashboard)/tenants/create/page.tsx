"use client"

import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { ArrowLeft } from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { TenantForm } from "@/components/tenants/tenant-form"
import { storeTenantInvite } from "@/components/tenants/tenant-invite-panel"
import { useCreateTenant } from "@/hooks/use-tenants"
import type { ApiResponse, CreateTenantRequest, CreateTenantResponse } from "@/lib/api/types"

export default function CreateTenantPage() {
  const router = useRouter()
  const { mutate: createTenant, isPending } = useCreateTenant()

  const handleSubmit = (payload: CreateTenantRequest) => {
    createTenant(payload, {
      onSuccess: (res) => {
        const created = (res as ApiResponse<CreateTenantResponse>)?.data
        if (created?.id && created.invite?.inviteLink) {
          storeTenantInvite(created.id, created.invite)
          router.push(`/tenants/${created.id}?invite=1`)
          return
        }
        if (created?.id) {
          router.push(`/tenants/${created.id}`)
          return
        }
        router.push("/tenants")
      },
    })
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <Breadcrumbs items={[{ label: "Tenants", href: "/tenants" }, { label: "Add tenant" }]} />
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push("/tenants")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Add Tenant</h1>
          <p className="text-sm text-muted-foreground">Create a new institute or school. All fields are required.</p>
        </div>
      </div>

      <TenantForm
        mode="create"
        isPending={isPending}
        submitLabel="Create Tenant"
        onSubmit={handleSubmit}
        onCancel={() => router.push("/tenants")}
      />
    </motion.div>
  )
}
