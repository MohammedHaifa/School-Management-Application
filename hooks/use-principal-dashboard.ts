"use client"

import { useQuery } from "@tanstack/react-query"
import { principalDashboardApi } from "@/lib/api/principal-dashboard"
import { config } from "@/lib/config"
import { useAuthStore } from "@/stores/auth-store"

export function usePrincipalHome(options?: { enabled?: boolean }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const userType = useAuthStore((s) => s.user?.userType)

  const enabled =
    (options?.enabled ?? true) &&
    config.isTenantHost &&
    isAuthenticated &&
    userType !== "company"

  return useQuery({
    queryKey: ["principal-dashboard", "me"],
    queryFn: () => principalDashboardApi.getHome(),
    enabled,
    staleTime: 60_000,
    retry: 1,
  })
}
