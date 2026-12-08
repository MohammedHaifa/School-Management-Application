"use client"

import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { ArrowLeft, Loader2 } from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { TenantForm } from "@/components/tenants/tenant-form"
import { useReplaceTenantModules, useTenant, useTenantModules, useUpdateTenant } from "@/hooks/use-tenants"
import type { CreateTenantRequest } from "@/lib/api/types"

export default function EditTenantPage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string
  const { data: tenant, isLoading, isError } = useTenant(id)
  const { data: modules, isLoading: modulesLoading } = useTenantModules(id)
  const { mutateAsync: updateTenant, isPending } = useUpdateTenant()
  const { mutateAsync: replaceModules, isPending: isReplacing } = useReplaceTenantModules()

  const crumbs = [
    { label: "Tenants", href: "/tenants" },
    { label: tenant?.schoolName || "Tenant", href: `/tenants/${id}` },
    { label: "Edit" },
  ]

  const handleSubmit = async (payload: CreateTenantRequest) => {
    await updateTenant({ id, data: payload })
    await replaceModules({ id, enabled: payload.enabledModules ?? [] })
    router.push(`/tenants/${id}`)
  }

  if (isLoading || modulesLoading) {
    return (
      <div className="space-y-6">
        <Breadcrumbs items={crumbs} />
        <div className="flex min-h-[400px] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    )
  }

  if (isError || !tenant) {
    return (
      <div className="space-y-6">
        <Breadcrumbs items={crumbs} />
        <div className="flex min-h-[400px] flex-col items-center justify-center gap-3">
          <p className="text-muted-foreground">Tenant not found.</p>
          <Button variant="outline" asChild>
            <Link href="/tenants">Back to Tenants</Link>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <Breadcrumbs items={crumbs} />
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push(`/tenants/${id}`)}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Edit Tenant</h1>
          <p className="text-sm text-muted-foreground">Update the information for {tenant.schoolName}.</p>
        </div>
      </div>

      <TenantForm
        mode="edit"
        tenant={tenant}
        isPending={isPending || isReplacing}
        submitLabel="Save Changes"
        initialEnabledModules={modules?.enabled ?? []}
        moduleUsage={modules?.usage}
        onSubmit={handleSubmit}
        onCancel={() => router.push(`/tenants/${id}`)}
      />
    </motion.div>
  )
}
