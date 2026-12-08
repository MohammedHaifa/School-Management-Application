"use client"

import { Building2, Check, ChevronsUpDown, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useCorporateCampuses, useSwitchCampus } from "@/hooks/use-corporate-session"
import { useAuthStore } from "@/stores/auth-store"

export function CampusSwitcher() {
  const corporateAdminId = useAuthStore((state) => state.user?.corporateAdminId)
  const { data, isLoading } = useCorporateCampuses()
  const switchCampus = useSwitchCampus()

  if (!corporateAdminId) return null

  const campuses = data?.campuses ?? []
  const current = campuses.find((campus) => campus.current)
  const label = current?.schoolName || data?.corporateName || "Campuses"

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="max-w-[220px] gap-1.5"
          disabled={switchCampus.isPending}
          aria-label="Switch campus"
        >
          {switchCampus.isPending || isLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Building2 className="h-3.5 w-3.5" />
          )}
          <span className="truncate">{label}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="font-normal">
          <p className="text-sm font-medium">{data?.corporateName || "Your schools"}</p>
          <p className="text-xs text-muted-foreground">Switch campus. Each school keeps its own data.</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {campuses.length === 0 && !isLoading ? (
          <DropdownMenuItem disabled>No schools linked yet.</DropdownMenuItem>
        ) : (
          campuses.map((campus) => (
            <DropdownMenuItem
              key={campus.tenantId}
              disabled={campus.current || switchCampus.isPending}
              onClick={() => {
                if (campus.current) return
                switchCampus.mutate({ tenantId: campus.tenantId, schoolName: campus.schoolName })
              }}
            >
              <Check className={`me-2 h-4 w-4 ${campus.current ? "opacity-100" : "opacity-0"}`} />
              <span className="min-w-0 flex-1">
                <span className="block truncate">{campus.schoolName}</span>
                {campus.city ? <span className="block truncate text-xs text-muted-foreground">{campus.city}</span> : null}
              </span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
