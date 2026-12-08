"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Building2, Eye, MoreHorizontal, Wallet } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { DynamicDataTable, type ApiColumn } from "@/components/shared/dynamic-data-table"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useBillingList } from "@/hooks/use-billing"
import type { BillingListRow } from "@/lib/api/billing"
import { cn } from "@/lib/utils"

const planColors: Record<string, string> = {
  free: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  starter: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
  growth: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
  enterprise: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300",
}

const statusColors: Record<string, string> = {
  paid: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
  partial: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-300",
  overdue: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
  pending: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
}

function rupees(n: number) {
  return `₹${Number(n || 0).toLocaleString("en-IN")}`
}

function periodLabel(start?: string, end?: string) {
  if (!start || !end) return "—"
  const from = new Date(start)
  const to = new Date(end)
  return `${from.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} – ${to.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
}

function UsageBar({ used, limit }: { used: number; limit: number }) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0
  return (
    <div className="min-w-[110px] space-y-1">
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            "h-full rounded-full",
            pct >= 100 ? "bg-destructive" : pct >= 85 ? "bg-amber-500" : "bg-primary",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {used.toLocaleString("en-IN")} / {limit.toLocaleString("en-IN")}
        {pct >= 100 ? " · blocked" : ""}
      </p>
    </div>
  )
}

const columns: ApiColumn[] = [
  { field: "schoolName", headerName: "School" },
  { field: "annualAmount", headerName: "Annual subscription" },
  { field: "periodStart", headerName: "Period" },
  { field: "paid", headerName: "Paid / due" },
  { field: "smsUsed", headerName: "SMS" },
  { field: "whatsappUsed", headerName: "WhatsApp" },
  { field: "subscriptionStatus", headerName: "Status" },
]

export default function BillingPage() {
  const router = useRouter()
  const { data, isLoading } = useBillingList()
  const rows = data?.rows || []
  const kpis = data?.kpis

  const renderCell = ({ row, field }: { row: BillingListRow; field: string; value: unknown }) => {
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
              <Link href={`/billing/${row.tenantId}`} className="block truncate font-medium text-foreground hover:underline">
                {row.schoolName}
              </Link>
              <p className="truncate text-sm text-muted-foreground">{row.city || "—"}</p>
            </div>
          </div>
        )
      case "annualAmount":
        return (
          <div>
            <p className="font-medium">{rupees(row.annualAmount)}</p>
            <Badge variant="secondary" className={cn("mt-1 capitalize", planColors[row.plan] || planColors.free)}>
              {row.plan}
            </Badge>
          </div>
        )
      case "periodStart":
        return <span className="text-sm">{periodLabel(row.periodStart, row.periodEnd)}</span>
      case "paid":
        return (
          <div>
            <p className="font-medium">{rupees(row.paid)} paid</p>
            <p className="text-xs text-muted-foreground">{rupees(row.due)} due</p>
          </div>
        )
      case "smsUsed":
        return <UsageBar used={row.smsUsed} limit={row.smsLimit} />
      case "whatsappUsed":
        return <UsageBar used={row.whatsappUsed} limit={row.whatsappLimit} />
      case "subscriptionStatus":
        return (
          <Badge variant="secondary" className={cn("capitalize", statusColors[row.subscriptionStatus] || statusColors.pending)}>
            {row.subscriptionStatus}
          </Badge>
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
        title="Billing"
        description="Annual school subscriptions, installment payments, and included SMS / WhatsApp limits"
      />

      {kpis && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Kpi title="Active subscriptions" value={String(kpis.schoolCount)} hint={`${rupees(kpis.contracted)} contracted`} />
          <Kpi title="Collected" value={rupees(kpis.collected)} hint={`${rupees(kpis.outstanding)} still due`} />
          <Kpi title="Overdue" value={String(kpis.overdueCount)} hint="Schools past a due date" />
          <Kpi
            title="SMS this month"
            value={kpis.smsSent.toLocaleString("en-IN")}
            hint={`of ${kpis.smsIncluded.toLocaleString("en-IN")} included`}
          />
          <Kpi
            title="WhatsApp this month"
            value={kpis.whatsappSent.toLocaleString("en-IN")}
            hint={`of ${kpis.whatsappIncluded.toLocaleString("en-IN")} included`}
          />
        </div>
      )}

      {!isLoading && rows.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No schools yet"
          description="Add a tenant first. A billing profile is created automatically."
          action={{ label: "Go to Tenants", onClick: () => router.push("/tenants") }}
        />
      ) : (
        <DynamicDataTable
          data={rows}
          apiColumns={columns}
          renderCell={renderCell}
          isLoading={isLoading}
          searchPlaceholder="Search schools..."
          idField="tenantId"
          renderActions={(row) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreHorizontal className="h-4 w-4" />
                  <span className="sr-only">Open menu</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => router.push(`/billing/${row.tenantId}`)}>
                  <Wallet className="mr-2 h-4 w-4" />
                  Open billing
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push(`/tenants/${row.tenantId}`)}>
                  <Eye className="mr-2 h-4 w-4" />
                  View school
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />
      )}
    </motion.div>
  )
}

function Kpi({ title, value, hint }: { title: string; value: string; hint: string }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <p className="text-xs text-muted-foreground">{title}</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  )
}
