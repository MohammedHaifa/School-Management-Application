"use client"

import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "@/components/ui/sonner"
import { setCorporateAccessRevokedHandler } from "@/lib/api/client"
import { authApi } from "@/lib/api/auth"
import { getSignInPath } from "@/lib/config"
import { useAuthStore } from "@/stores/auth-store"
import { usePermissionStore } from "@/stores/permission-store"

/**
 * A revoked campus session arrives as HTTP 401 CORPORATE_ACCESS_REVOKED.
 * Sign the person out and show that message. Do not call this a normal logout.
 */
export function CorporateAccessGuard() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const logout = useAuthStore((state) => state.logout)
  const signingOut = useRef(false)

  useEffect(() => {
    setCorporateAccessRevokedHandler((message) => {
      if (signingOut.current) return
      signingOut.current = true
      void (async () => {
        try {
          await authApi.logout()
        } catch {
          // The cookie is already cleared on the revoked response.
        }
        usePermissionStore.getState().reset()
        queryClient.clear()
        logout()
        toast.error(message || "This campus is no longer available. Sign in again.")
        router.replace(getSignInPath())
      })()
    })
    return () => setCorporateAccessRevokedHandler(null)
  }, [logout, queryClient, router])

  return null
}
