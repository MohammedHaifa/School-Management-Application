"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { motion } from "framer-motion"
import { ArrowLeft, Building2, Calendar, Copy, Globe, Loader2, MapPin, Pencil, Phone, User, Wallet } from "lucide-react"
import { toast } from "@/components/ui/sonner"
import { eduxOpenLink } from "@/lib/edux/app-link"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { clearTenantInvite, readTenantInvite, TenantInvitePanel } from "@/components/tenants/tenant-invite-panel"
import { useTenant, useTenantModules } from "@/hooks/use-tenants"
import { PRODUCT_MODULES } from "@/lib/modules/product-modules.js"
import type { TenantAdminInvite } from "@/lib/api/types"

const subscriptionColors: Record<string, string> = {
  free: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  starter: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
  growth: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
  enterprise: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300",
}

const statusColors: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
  inactive: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  suspended: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
}

function formatDate(dateString?: string) {
  if (!dateString) return "—"
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  })
}

export default function TenantDetailPage() {
  const params = useParams()
  const router = useRouter()
  const searchParams = useSearchParams()
  const id = params.id as string
  const { data: tenant, isLoading, isError } = useTenant(id)
  const { data: modules } = useTenantModules(id)
  const [invite, setInvite] = useState<TenantAdminInvite | null>(null)

  useEffect(() => {
    if (!id) return
    if (searchParams.get("invite") !== "1") return
    setInvite(readTenantInvite(id))
  }, [id, searchParams])

  const dismissInvite = () => {
    clearTenantInvite(id)
    setInvite(null)
    router.replace(`/tenants/${id}`)
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Breadcrumbs items={[{ label: "Tenants", href: "/tenants" }, { label: "Tenant" }]} />
        <div className="flex min-h-[400px] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    )
  }

  if (isError || !tenant) {
    return (
      <div className="space-y-6">
        <Breadcrumbs items={[{ label: "Tenants", href: "/tenants" }, { label: "Tenant" }]} />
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
      <Breadcrumbs items={[{ label: "Tenants", href: "/tenants" }, { label: tenant.schoolName }]} />
      <PageHeader title={tenant.schoolName} description={tenant.caption || "School profile and onboarding details"}>
        <Button variant="outline" onClick={() => router.push("/tenants")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
        <Button variant="outline" asChild>
          <Link href={`/tenants/${tenant.id}/edit`}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href={`/billing/${tenant.id}`}>
            <Wallet className="mr-2 h-4 w-4" />
            Billing
          </Link>
        </Button>
      </PageHeader>

      {invite && <TenantInvitePanel invite={invite} onDone={dismissInvite} />}

      <Card className="max-w-3xl">
        <CardContent className="space-y-8 pt-6">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-primary/10 shrink-0">
              {tenant.logo ? (
                <img
                  src={tenant.logo}
                  alt={tenant.schoolName}
                  className="h-14 w-14 rounded-lg object-cover"
                />
              ) : (
                <Building2 className="h-7 w-7 text-primary" />
              )}
            </div>
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="secondary"
                  className={subscriptionColors[tenant.subscriptionPlan] || subscriptionColors.free}
                >
                  {tenant.subscriptionPlan}
                </Badge>
                <Badge variant="secondary" className={statusColors[tenant.status || "active"]}>
                  {tenant.status || "active"}
                </Badge>
              </div>
              {tenant.caption && <p className="text-sm text-muted-foreground">{tenant.caption}</p>}
            </div>
          </div>

          <section className="space-y-3">
            <h3 className="flex items-center gap-2 border-b pb-2 text-sm font-medium">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              Contact Address
            </h3>
            <div className="pl-6 space-y-1 text-sm">
              <p className="text-foreground">{tenant.contactAddress?.street || "—"}</p>
              <p className="text-muted-foreground">
                {[tenant.contactAddress?.city, tenant.contactAddress?.state, tenant.contactAddress?.zip]
                  .filter(Boolean)
                  .join(", ") || "—"}
              </p>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="flex items-center gap-2 border-b pb-2 text-sm font-medium">
              <Phone className="h-4 w-4 text-muted-foreground" />
              Contact Information
            </h3>
            <div className="grid grid-cols-1 gap-4 pl-6 text-sm sm:grid-cols-2">
              <div>
                <p className="text-muted-foreground">Phone</p>
                <p className="font-medium text-foreground">{tenant.contactPhone || "—"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Email</p>
                <p className="font-medium text-foreground">{tenant.contactEmail || "—"}</p>
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="flex items-center gap-2 border-b pb-2 text-sm font-medium">
              <User className="h-4 w-4 text-muted-foreground" />
              Admins{tenant.users && tenant.users.length > 1 ? ` (${tenant.users.length})` : ""}
            </h3>
            {tenant.users && tenant.users.length > 0 ? (
              <div className="space-y-3 pl-6 text-sm">
                {tenant.users.map((admin) => (
                  <div key={admin.id} className="grid grid-cols-1 gap-4 border-b pb-2 last:border-b-0 last:pb-0 sm:grid-cols-3">
                    <div>
                      <p className="text-muted-foreground">Name</p>
                      <p className="font-medium text-foreground">{admin.fullName || "N/A"}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Email</p>
                      <p className="font-medium text-foreground">{admin.email || "N/A"}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Phone</p>
                      <p className="font-medium text-foreground">{admin.phone || "N/A"}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="pl-6 text-sm text-muted-foreground">No admin assigned.</p>
            )}
          </section>

          {tenant.domain && (
            <section className="space-y-3">
              <h3 className="flex items-center gap-2 border-b pb-2 text-sm font-medium">
                <Globe className="h-4 w-4 text-muted-foreground" />
                Domain
              </h3>
              <div className="flex flex-col gap-3 pl-6 text-sm sm:flex-row sm:items-center sm:justify-between">
                <a
                  href={tenant.domain.startsWith("http") ? tenant.domain : `https://${tenant.domain}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  {tenant.domain}
                </a>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-fit"
                  onClick={async () => {
                    const link = eduxOpenLink(tenant.domain)
                    if (!link) return
                    try {
                      await navigator.clipboard.writeText(link)
                      toast.success("App link copied")
                    } catch {
                      toast.error("Could not copy the app link")
                    }
                  }}
                >
                  <Copy className="mr-2 h-4 w-4" />
                  Copy app link
                </Button>
              </div>
            </section>
          )}

          <section className="space-y-3">
            <h3 className="flex items-center gap-2 border-b pb-2 text-sm font-medium">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              Timeline
            </h3>
            <div className="grid grid-cols-1 gap-4 pl-6 text-sm sm:grid-cols-2">
              <div>
                <p className="text-muted-foreground">Created</p>
                <p className="font-medium text-foreground">{formatDate(tenant.createdAt)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Last Updated</p>
                <p className="font-medium text-foreground">{formatDate(tenant.updatedAt)}</p>
              </div>
            </div>
          </section>
        </CardContent>
      </Card>

      <Card className="max-w-3xl">
        <CardContent className="space-y-4 pt-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-medium">Product services</h3>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/tenants/${tenant.id}/edit#services`}>Edit services</Link>
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {PRODUCT_MODULES.map((mod) => {
              const on = modules?.enabled?.includes(mod.key)
              return (
                <Badge key={mod.key} variant={on ? "secondary" : "outline"}>
                  {mod.label}
                  {on ? "" : " · off"}
                </Badge>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}
