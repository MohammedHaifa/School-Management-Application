"use client"

import type React from "react"
import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuthStore } from "@/stores/auth-store"
import { config } from "@/lib/config"
import { authApi } from "@/lib/api/auth"
import { DashboardSkeleton } from "@/components/shared/loading-skeleton"

interface AuthGuardProps {
  children: React.ReactNode
}

export function AuthGuard({ children }: AuthGuardProps) {
  const router = useRouter()
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const isLoading = useAuthStore((state) => state.isLoading)
  const userType = useAuthStore((state) => state.user?.userType)
  const logout = useAuthStore((state) => state.logout)
  const isCompanyOnTenantHost = config.isTenantHost && userType === "company"
  const isTenantOnCompanyHost = config.isCompanyHost && !!userType && userType !== "company"
  const isWrongHostSession = isCompanyOnTenantHost || isTenantOnCompanyHost

  useEffect(() => {
    if (isLoading) return
    if (isWrongHostSession) {
      void (async () => {
        try {
          await authApi.logout()
        } catch {
          // Still drop the client session if the cookie clear fails
        }
        logout()
        router.replace(config.isCompanyHost ? "/login" : "/home")
      })()
      return
    }
    if (!isAuthenticated) {
      router.replace(config.isCompanyHost ? "/login" : "/home")
    }
  }, [isAuthenticated, isWrongHostSession, isLoading, logout, router])

  if (isLoading || isWrongHostSession) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8">
        <DashboardSkeleton />
      </div>
    )
  }

  if (!isAuthenticated) {
    return null
  }

  return <>{children}</>
}
