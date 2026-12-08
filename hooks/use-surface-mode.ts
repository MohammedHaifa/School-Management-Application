"use client"

import { useCallback, useMemo } from "react"
import { useRouter } from "next/navigation"
import { useAuthStore } from "@/stores/auth-store"
import { usePermissionStore } from "@/stores/permission-store"
import { useSurfaceStore } from "@/stores/surface-store"
import {
  hasParentSurface,
  hasStaffSurface,
  isDualSurfaceUser,
  type AppSurface,
} from "@/lib/auth/surface-mode"
import { config } from "@/lib/config"

/**
 * Dual staff+parent surface (#12): mode, capabilities, and toggle with navigation.
 */
export function useSurfaceMode() {
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const roles = usePermissionStore((s) => s.roles)
  const permissions = usePermissionStore((s) => s.permissions)
  const isLoaded = usePermissionStore((s) => s.isLoaded)
  const loadedUserId = usePermissionStore((s) => s.loadedUserId)
  const currentUserId = user?.id || (user as { userId?: string } | null)?.userId
  const permsBelongToUser = Boolean(currentUserId && loadedUserId === currentUserId)

  const mode = useSurfaceStore((s) => s.mode)
  const setModeStore = useSurfaceStore((s) => s.setMode)

  const effectiveRoles = useMemo(() => {
    if (permsBelongToUser && roles?.length) return roles.map((r) => ({ id: r.id, name: r.name }))
    return (user?.roles ?? []).map((r) => ({ id: r.id, name: r.name }))
  }, [permsBelongToUser, roles, user?.roles])

  const permissionCodes = useMemo(
    () => (isLoaded ? permissions : undefined),
    [isLoaded, permissions],
  )

  const canParent = useMemo(
    () =>
      hasParentSurface({
        roles: effectiveRoles,
        permissionCodes: permsBelongToUser ? permissionCodes : undefined,
      }),
    [effectiveRoles, permissionCodes, permsBelongToUser],
  )

  const canStaff = useMemo(
    () =>
      hasStaffSurface({
        roles: effectiveRoles,
        permissionCodes: permsBelongToUser ? permissionCodes : undefined,
      }),
    [effectiveRoles, permissionCodes, permsBelongToUser],
  )

  const isDual = useMemo(
    () =>
      !config.isCompanyHost &&
      isDualSurfaceUser({
        roles: effectiveRoles,
        permissionCodes: permsBelongToUser ? permissionCodes : undefined,
      }),
    [effectiveRoles, permissionCodes, permsBelongToUser],
  )

  const setMode = useCallback(
    (next: AppSurface, opts?: { navigate?: boolean }) => {
      setModeStore(next)
      if (opts?.navigate === false) return
      if (next === "parent") {
        router.push("/parent-portal")
      } else {
        router.push("/dashboard")
      }
    },
    [router, setModeStore],
  )

  const toggle = useCallback(() => {
    setMode(mode === "staff" ? "parent" : "staff")
  }, [mode, setMode])

  return {
    mode,
    setMode,
    toggle,
    isDual,
    canParent,
    canStaff,
    /** Show header toggle only for dual users on tenant host */
    showToggle: isDual,
  }
}
