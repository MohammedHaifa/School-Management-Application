"use client"

import { useQuery } from "@tanstack/react-query"
import { teacherDashboardApi } from "@/lib/api/teacher-dashboard"
import { config } from "@/lib/config"
import { useAuthStore } from "@/stores/auth-store"

/**
 * Load teacher home summary for the current session (tenant staff only).
 */
export function useTeacherHome(options?: { enabled?: boolean }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const userType = useAuthStore((s) => s.user?.userType)

  const enabled =
    (options?.enabled ?? true) &&
    config.isTenantHost &&
    isAuthenticated &&
    userType !== "company"

  return useQuery({
    queryKey: ["teacher-dashboard", "me"],
    queryFn: () => teacherDashboardApi.getMyHome(),
    enabled,
    staleTime: 60_000,
    retry: 1,
  })
}
