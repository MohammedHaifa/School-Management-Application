"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { toast } from "@/components/ui/sonner"
import { corporatesApi } from "@/lib/api/corporates"
import { ApiError } from "@/lib/api/client"
import { isCorporateAccessRevoked } from "@/lib/auth/corporate-session.js"
import { useAuthStore } from "@/stores/auth-store"
import { usePermissionStore } from "@/stores/permission-store"

export function useMasterDashboard() {
  const corporateAdminId = useAuthStore((state) => state.user?.corporateAdminId)

  return useQuery({
    queryKey: ["corporate-master-dashboard", corporateAdminId],
    queryFn: async () => {
      const response = await corporatesApi.masterDashboard()
      return response.data
    },
    enabled: Boolean(corporateAdminId),
    // Attendance is read on each request. A fresh visit should not keep the morning figure.
    staleTime: 0,
  })
}

export function useCorporateCampuses() {
  const corporateAdminId = useAuthStore((state) => state.user?.corporateAdminId)

  return useQuery({
    queryKey: ["corporate-campuses", corporateAdminId],
    queryFn: async () => {
      const response = await corporatesApi.myCampuses()
      return response.data
    },
    enabled: Boolean(corporateAdminId),
    staleTime: 30_000,
  })
}

export function useSwitchCampus() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const setAuth = useAuthStore((state) => state.setAuth)

  return useMutation({
    mutationFn: (input: { tenantId: string; schoolName?: string }) => corporatesApi.switchCampus(input.tenantId),
    onSuccess: (response, input) => {
      const user = response.data?.user
      const token = response.data?.token
      if (!user || !token) {
        toast.error("Could not switch campus.")
        return
      }
      usePermissionStore.getState().reset()
      queryClient.clear()
      setAuth(user, token)
      toast.success(input.schoolName ? `Switched to ${input.schoolName}.` : "Campus switched.")
      router.push("/dashboard")
    },
    onError: (error: Error) => {
      if (error instanceof ApiError && isCorporateAccessRevoked(error.status, error.data)) return
      toast.error(error.message || "Could not switch campus.")
    },
  })
}
