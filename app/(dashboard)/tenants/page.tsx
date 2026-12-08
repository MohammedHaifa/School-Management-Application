"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Building2, Plus, MoreHorizontal, Eye, Pencil, Mail, Phone, Globe, Wallet } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { DynamicDataTable, type ApiColumn } from "@/components/shared/dynamic-data-table"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useTenants } from "@/hooks/use-tenants"

interface TenantAdmin {
  id: string
  fullName: string
  email: string
  phone: string | null
}

interface TenantData {
  id: string
  schoolName: string
  domain?: string | null
  logo?: string | null
  caption?: string | null
  contactAddress: {
    street: string
    city: string
    state: string
    zip: string
  }
  contactPhone: string
  contactEmail: string
  subscriptionPlan: string
  status?: string
  users?: TenantAdmin[]
  createdAt: string
  updatedAt: string
}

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

export default function TenantsPage() {
  const router = useRouter()
  const { data, isLoading } = useTenants()

  const tenants = (data?.data?.rows || []) as TenantData[]
  const apiColumns: ApiColumn[] = data?.data?.columns || [
    { field: "schoolName", headerName: "School Name" },
    { field: "adminEmail", headerName: "Admin Email" },
    { field: "contactEmail", headerName: "Contact Email" },
    { field: "contactPhone", headerName: "Contact Phone" },
    { field: "domain", headerName: "Domain" },
    { field: "subscriptionPlan", headerName: "Plan" },
  ]

  const renderCell = ({ row, field, value }: { row: TenantData; field: string; value: unknown }) => {
    switch (field) {
      case "schoolName":
        return (
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 shrink-0">
              {row.logo ? (
                <img
                  src={row.logo || "/placeholder.svg"}
                  alt={row.schoolName}
                  className="h-10 w-10 rounded-lg object-cover"
                />
              ) : (
                <Building2 className="h-5 w-5 text-primary" />
              )}
            </div>
            <div className="min-w-0">
              <Link href={`/tenants/${row.id}`} className="block truncate font-medium text-foreground hover:underline">
                {row.schoolName}
              </Link>
              <p className="text-sm text-muted-foreground truncate">
                {row.contactAddress?.city}, {row.contactAddress?.state}
              </p>
            </div>
          </div>
        )

      case "adminEmail": {
        const primary = row.users?.[0]
        const extra = (row.users?.length ?? 0) - 1
        return (
          <div>
            <div className="flex items-center gap-2">
              <p className="font-medium text-foreground">{primary?.fullName || "N/A"}</p>
              {extra > 0 && (
                <Badge variant="outline" className="text-xs">
                  +{extra} more
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">{primary?.email || "N/A"}</p>
          </div>
        )
      }

      case "contactEmail":
        return (
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{row.contactEmail}</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Phone className="h-3.5 w-3.5 shrink-0" />
              <span>{row.contactPhone}</span>
            </div>
          </div>
        )

      case "domain":
        return row.domain ? (
          <div className="flex items-center gap-2 text-sm">
            <Globe className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <span className="text-foreground">{row.domain}</span>
          </div>
        ) : (
          <span className="text-muted-foreground text-sm">Not configured</span>
        )

      case "subscriptionPlan":
        return (
          <Badge variant="secondary" className={subscriptionColors[row.subscriptionPlan] || subscriptionColors.free}>
            {row.subscriptionPlan}
          </Badge>
        )

      case "status":
        return (
          <Badge variant="secondary" className={statusColors[row.status || "active"]}>
            {row.status || "active"}
          </Badge>
        )

      default:
        return undefined
    }
  }

  const renderActions = (row: TenantData) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <MoreHorizontal className="h-4 w-4" />
          <span className="sr-only">Open menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => router.push(`/tenants/${row.id}`)}>
          <Eye className="mr-2 h-4 w-4" />
          View Details
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push(`/tenants/${row.id}/edit`)}>
          <Pencil className="mr-2 h-4 w-4" />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push(`/billing/${row.id}`)}>
          <Wallet className="mr-2 h-4 w-4" />
          Billing
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <PageHeader title="Tenants" description="Manage all registered institutes and schools">
        <Button asChild>
          <Link href="/tenants/create">
            <Plus className="mr-2 h-4 w-4" />
            Add Tenant
          </Link>
        </Button>
      </PageHeader>

      {!isLoading && tenants.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No tenants yet"
          description="Get started by adding your first institute or school to the platform."
          action={{
            label: "Add Tenant",
            onClick: () => router.push("/tenants/create"),
          }}
        />
      ) : (
        <DynamicDataTable
          data={tenants}
          apiColumns={apiColumns}
          renderCell={renderCell}
          renderActions={renderActions}
          isLoading={isLoading}
          searchPlaceholder="Search tenants..."
          idField="id"
        />
      )}
    </motion.div>
  )
}
