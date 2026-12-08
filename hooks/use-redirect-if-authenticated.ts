"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuthStore } from "@/stores/auth-store"
import { config } from "@/lib/config"
import { authApi } from "@/lib/api/auth"
import { resolvePostLoginPath } from "@/lib/auth/surface-mode"
import { getPreferredSurface } from "@/stores/surface-store"

/**
 * If Zustand already has a session, send the user to their app home
 * instead of the public login / school landing page.
 */
export function useRedirectIfAuthenticated() {
  const router = useRouter()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const isLoading = useAuthStore((s) => s.isLoading)
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const userType = user?.userType
  const isWrongHostSession =
    (config.isTenantHost && userType === "company") ||
    (config.isCompanyHost && !!userType && userType !== "company")

  useEffect(() => {
    if (isLoading) return

    if (isWrongHostSession) {
      void (async () => {
        try {
          await authApi.logout()
        } catch {
          // Client session still needs to drop if cookie clear fails
        }
        logout()
      })()
      return
    }

    if (!isAuthenticated) return

    if (userType === "company") {
      router.replace("/tenants")
      return
    }

    router.replace(
      resolvePostLoginPath({
        roles: user?.roles,
        preferredSurface: getPreferredSurface(),
      }),
    )
  }, [isAuthenticated, isLoading, isWrongHostSession, logout, router, user?.roles, userType])

  return isLoading || (isAuthenticated && !isWrongHostSession)
}
