"use client"

import type React from "react"
import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { useExactPermission, usePermission, usePermissionsLoaded } from "@/hooks/use-permission"
import { getViewPermission } from "@/lib/rbac/route-permissions"
import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { useAuthStore } from "@/stores/auth-store"
import { usePermissionStore } from "@/stores/permission-store"

/** Dashboard paths company (platform) users may open (#13). */
const COMPANY_ALLOWED_PATH_PREFIXES = [
  "/dashboard",
  "/tenants",
  "/corporates",
  "/billing",
  "/referrals",
  "/company-users",
  "/curriculum",
  "/textbooks",
  "/walkthroughs",
]

/** Company-only pages. School users must not open these on any host. */
const COMPANY_ONLY_PATH_PREFIXES = [
  "/tenants",
  "/corporates",
  "/billing",
  "/referrals",
  "/company-users",
  "/curriculum",
  "/textbooks",
  "/walkthroughs",
]

function pathStartsWith(pathname: string | null, prefixes: string[]): boolean {
  if (!pathname) return false
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

function isCompanyAllowedPath(pathname: string | null): boolean {
  return pathStartsWith(pathname, COMPANY_ALLOWED_PATH_PREFIXES)
}

function isCompanyOnlyPath(pathname: string | null): boolean {
  return pathStartsWith(pathname, COMPANY_ONLY_PATH_PREFIXES)
}

/**
 * Layout-level page entry gate.
 * Uses the shared route → permission map; paths with no mapping are allowed
 * (e.g. rare utility pages). Backend still enforces API authz.
 *
 * Company users are restricted to platform pages only (#13).
 */
export function PagePermissionGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const isLoaded = usePermissionsLoaded()
  const user = useAuthStore((s) => s.user) as { userType?: string } | null
  const viewPermission = getViewPermission(pathname)
  const canViewMapped = usePermission(viewPermission ?? "dashboard:view")
  // Student Dashboard USP: parents (parent-portal) OR staff (students:read)
  const isStudentDashboard = !!pathname?.startsWith("/student-dashboard")
  const isZai = pathname === "/zai" || !!pathname?.startsWith("/zai/")
  const canParentPortal = usePermission("parent-portal:access")
  const canStudentsRead = usePermission("students:read")
  const canQueryBot = usePermission("query-bot:ask")
  const canStudentFees = useExactPermission("student-fees:read")
  const canAccounts = useExactPermission("accounts:read")
  const isFinanceHome = pathname === "/finance"
  const isMyAttendance =
    pathname === "/staff-attendance/me" || !!pathname?.startsWith("/staff-attendance/me/")
  const isStaffAttendanceTree =
    pathname === "/staff-attendance" || !!pathname?.startsWith("/staff-attendance/")
  const canOwnAttendance = usePermission("staff-attendance:read:own")
  const canRosterAttendance = useExactPermission("staff-attendance:read")
  const canView = isFinanceHome
    ? canStudentFees || canAccounts
    : isStudentDashboard
    ? canParentPortal || canStudentsRead
    : isZai
      ? canQueryBot || canParentPortal
    : isMyAttendance
      ? canOwnAttendance || canRosterAttendance
      : isStaffAttendanceTree
        ? canRosterAttendance
        : canViewMapped

  const isCompanyUser = user?.userType === "company"
  const isHrefEntitled = usePermissionStore((s) => s.isHrefEntitled)

  useEffect(() => {
    if (!isLoaded) return
    if (isStaffAttendanceTree && !isMyAttendance && !canRosterAttendance && canOwnAttendance) {
      router.replace("/staff-attendance/me")
    }
  }, [
    isLoaded,
    isStaffAttendanceTree,
    isMyAttendance,
    canRosterAttendance,
    canOwnAttendance,
    router,
  ])

  if (!isLoaded) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (isStaffAttendanceTree && !isMyAttendance && !canRosterAttendance && canOwnAttendance) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  // #13 — company never enters tenant product pages (even with admin:super)
  if (isCompanyUser && !isCompanyAllowedPath(pathname)) {
    return <ForbiddenPage />
  }

  // Inverse: school users never enter company pages (even with admin:super)
  if (!isCompanyUser && isCompanyOnlyPath(pathname)) {
    return <ForbiddenPage />
  }

  if (!isCompanyUser && pathname && !isHrefEntitled(pathname)) {
    return <ForbiddenPage />
  }

  // No mapping configured → do not block (nav may still hide the link)
  // Exception: student-dashboard always uses dual check above
  if (!viewPermission && !isStudentDashboard) {
    return <>{children}</>
  }

  if (!canView) {
    return <ForbiddenPage />
  }

  return <>{children}</>
}
