import { Badge } from "@/components/ui/badge"
import type { CorporateSetup } from "@/lib/api/types"

const statusColors: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
  inactive: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  suspended: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
}

const setupColors: Record<string, string> = {
  complete: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300",
  expired: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
}

const setupLabels: Record<CorporateSetup, string> = {
  complete: "Ready",
  pending: "Pending setup",
  expired: "Link expired",
}

export function CorporateStatusBadge({ status }: { status?: string | null }) {
  const value = status || "active"
  return (
    <Badge variant="secondary" className={statusColors[value] || statusColors.active}>
      {value}
    </Badge>
  )
}

export function SetupBadge({ setup }: { setup: CorporateSetup | string }) {
  const value = (setup || "pending") as CorporateSetup
  return (
    <Badge variant="secondary" className={setupColors[value] || setupColors.pending}>
      {setupLabels[value] || setup}
    </Badge>
  )
}
