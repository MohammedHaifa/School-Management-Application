"use client"

import { useMemo } from "react"
import { useSearchParams } from "next/navigation"
import { useAuth } from "@/hooks/use-auth"
import { useRoles } from "@/hooks/use-permission"
import { resolveStaffDashboard } from "@/lib/dashboard/resolve-staff-dashboard"
import { GenericStaffDashboard } from "@/components/dashboard/generic-staff-dashboard"
import { TeacherDashboard } from "@/components/dashboard/teacher-dashboard"
import { PrincipalDashboard } from "@/components/dashboard/principal-dashboard"
import { CompanyDashboard } from "@/components/dashboard/company-dashboard"
import { useTeacherHome } from "@/hooks/use-teacher-dashboard"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * Staff / company home.
 *
 * Tenant staff: resolve principal | teacher | generic.
 * `?view=modules` forces the Generic launcher.
 */
export default function DashboardPage() {
  const { user, tenantInfo } = useAuth()
  const permissionRoles = useRoles()
  const searchParams = useSearchParams()
  const forceModules = searchParams?.get("view") === "modules"

  const displayName =
    (user as { firstName?: string } | null)?.firstName ||
    user?.fullName?.split(" ")[0] ||
    "there"

  const schoolName = tenantInfo?.schoolName ?? null

  const roles = useMemo(() => {
    if (permissionRoles?.length) {
      return permissionRoles.map((r) => ({ id: r.id, name: r.name }))
    }
    return (user?.roles ?? []).map((r) => ({
      id: r.id,
      name: r.name,
    }))
  }, [permissionRoles, user?.roles])

  const roleOnlyType = resolveStaffDashboard({ roles })

  const isCompanyUser = (user as { userType?: string } | null)?.userType === "company"

  const needAssignmentProbe =
    !isCompanyUser &&
    !forceModules &&
    roleOnlyType === "generic"

  const teacherHomeQuery = useTeacherHome({
    enabled: needAssignmentProbe,
  })

  if (isCompanyUser) {
    return <CompanyDashboard displayName={displayName} />
  }

  if (forceModules) {
    return (
      <GenericStaffDashboard
        displayName={displayName}
        schoolName={schoolName}
        roles={roles}
        resolvedType="generic"
        dedicatedHomePending={false}
      />
    )
  }

  if (roleOnlyType === "principal") {
    return (
      <PrincipalDashboard
        displayName={displayName}
        schoolName={schoolName}
        roles={roles}
      />
    )
  }

  if (roleOnlyType === "teacher") {
    return (
      <TeacherDashboard
        displayName={displayName}
        schoolName={schoolName}
        roles={roles}
      />
    )
  }

  if (needAssignmentProbe && teacherHomeQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      </div>
    )
  }

  if (teacherHomeQuery.data?.hasTeachingAssignments === true) {
    return (
      <TeacherDashboard
        displayName={displayName}
        schoolName={schoolName}
        roles={roles}
      />
    )
  }

  return (
    <GenericStaffDashboard
      displayName={displayName}
      schoolName={schoolName}
      roles={roles}
      resolvedType="generic"
      dedicatedHomePending={false}
    />
  )
}
