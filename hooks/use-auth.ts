"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { useAuthStore } from "@/stores/auth-store"
import { authApi } from "@/lib/api/auth"
import { config } from "@/lib/config"
import { resolvePostLoginPath } from "@/lib/auth/surface-mode"
import { getPreferredSurface } from "@/stores/surface-store"
import { usePermissionStore } from "@/stores/permission-store"
import type { LoginRequest } from "@/lib/api/types"
import { normalizeTenantInfo } from "@/lib/auth/tenant-brand"

function clearSessionCaches(queryClient: ReturnType<typeof useQueryClient>) {
  usePermissionStore.getState().reset()
  queryClient.clear()
}

export function useLogin() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { setAuth } = useAuthStore()

  return useMutation({
    mutationFn: (data: LoginRequest) => authApi.login(data),
    onSuccess: (response) => {
      const user = response.data?.user
      if (!user) {
        toast.error("Login failed", { description: "Invalid credentials" })
        return
      }
      if (config.isTenantHost && user.userType === "company") {
        toast.error("Login failed", {
          description: "This account cannot sign in to a school. Use the platform login.",
        })
        return
      }
      if (config.isCompanyHost && user.userType !== "company") {
        toast.error("Login failed", {
          description: "This account cannot sign in to the platform. Use the school login.",
        })
        return
      }

      clearSessionCaches(queryClient)
      setAuth(user, response.data?.token)
      toast.success("Login successful", {
        description: `Welcome back, ${user.fullName || "User"}!`,
      })

      // Redirect based on host type and staff/parent surface (#12 dual-role)
      if (user.userType === "company") {
        router.push("/tenants")
      } else {
        const path = resolvePostLoginPath({
          roles: user?.roles,
          preferredSurface: getPreferredSurface(),
        })
        router.push(path)
      }
    },
    onError: (error: Error) => {
      toast.error("Login failed", {
        description: error.message || "Invalid credentials",
      })
    },
  })
}

export function useLogout() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { logout } = useAuthStore()

  return async () => {
    try {
      // Server clears httpOnly cookie (+ optional blacklist)
      await authApi.logout()
    } catch {
      // Still clear client state if network fails
    }
    clearSessionCaches(queryClient)
    logout()
    toast.success("Logged out successfully")

    if (config.isCompanyHost) {
      router.push("/login")
    } else {
      router.push("/home")
    }
  }
}

export function useDomainResolver() {
  const setTenantInfo = useAuthStore((state) => state.setTenantInfo)

  return useQuery({
    queryKey: ["domain-resolve"],
    queryFn: async () => {
      const domain = window.location.origin
      const response = await authApi.resolveDomain({ domain })
      const tenant = normalizeTenantInfo(response) ?? normalizeTenantInfo(response?.data)
      if (tenant) setTenantInfo(tenant)
      return tenant
    },
    enabled: config.isTenantHost && typeof window !== "undefined",
    staleTime: 5 * 60 * 1000,
    retry: 1,
  })
}

/** School brand from the signed-in JWT tenant — used on the dashboard header. */
export function useSessionTenant() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const user = useAuthStore((state) => state.user) as { userType?: string } | null
  const tenantId = useAuthStore((state) => state.tenantId)
  const setTenantInfo = useAuthStore((state) => state.setTenantInfo)

  return useQuery({
    queryKey: ["session-tenant", tenantId],
    queryFn: async () => {
      const response = await authApi.getSessionTenant()
      const tenant = normalizeTenantInfo(response) ?? normalizeTenantInfo(response?.data)
      if (tenant) setTenantInfo(tenant)
      return tenant
    },
    enabled:
      config.isTenantHost &&
      isAuthenticated &&
      user?.userType !== "company",
    staleTime: 5 * 60 * 1000,
    retry: 1,
  })
}

export function useAuth() {
  const { user, token, isAuthenticated, isLoading, tenantId, tenantInfo } = useAuthStore()
  const logout = useLogout()

  return {
    user,
    token,
    isAuthenticated,
    isLoading,
    tenantId,
    tenantInfo,
    tenantName: normalizeTenantInfo(tenantInfo)?.schoolName ?? tenantInfo?.schoolName ?? null,
    logout,
  }
}
