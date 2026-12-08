"use client"

import { useQuery } from "@tanstack/react-query"
import { weatherApi } from "@/lib/api/weather"
import { config } from "@/lib/config"
import { useAuthStore } from "@/stores/auth-store"

/**
 * Decorative campus weather for tenant landing heroes.
 * Failures stay local — dashboards must not block on this query.
 */
export function useCampusWeather(options?: { enabled?: boolean }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const userType = useAuthStore((s) => s.user?.userType)

  const enabled =
    (options?.enabled ?? true) &&
    config.isTenantHost &&
    isAuthenticated &&
    userType !== "company"

  return useQuery({
    queryKey: ["campus-weather"],
    queryFn: () => weatherApi.getCampus(),
    enabled,
    staleTime: 15 * 60_000,
    retry: 0,
  })
}
