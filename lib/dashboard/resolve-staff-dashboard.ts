/**
 * Staff home dashboard type resolution.
 *
 * Product policy (see docs/staff-dashboards.md):
 *   principal | teacher | generic
 *
 * Priority: Principal/HM (school head) → Teacher → Generic.
 * Parent and company hosts are handled outside this helper.
 */

export type StaffDashboardType = "principal" | "teacher" | "generic"

/** School-head titles → Principal command center (when that UI ships). */
export const PRINCIPAL_ROLE_NAMES = [
  "Principal",
  "Head Master",
  "Headmaster",
  "School Admin",
] as const

/** Classroom teaching roles → Teacher dashboard (when that UI ships). */
export const TEACHER_ROLE_NAMES = [
  "Class Teacher",
  "Subject Teacher",
] as const

const principalSet = new Set<string>(PRINCIPAL_ROLE_NAMES)
const teacherSet = new Set<string>(TEACHER_ROLE_NAMES)

export type ResolveStaffDashboardInput = {
  /** JWT/auth roles: `{ id, name }[]` */
  roles?: ReadonlyArray<{ name?: string | null } | string> | null
  /**
   * Optional signal for multi-role / non-default role names:
   * true if the user has active teaching assignments (from /api/teacher-dashboard/me).
   */
  hasTeachingAssignments?: boolean
}

function roleNames(
  roles: ResolveStaffDashboardInput["roles"],
): string[] {
  if (!roles?.length) return []
  return roles
    .map((r) => (typeof r === "string" ? r : r?.name ?? ""))
    .map((n) => n.trim())
    .filter(Boolean)
}

/**
 * Resolve which staff dashboard variant a user should get.
 * Does not handle Parent or company users.
 */
export function resolveStaffDashboard(
  input: ResolveStaffDashboardInput = {},
): StaffDashboardType {
  const names = roleNames(input.roles)

  if (names.some((n) => principalSet.has(n))) {
    return "principal"
  }

  if (
    names.some((n) => teacherSet.has(n)) ||
    input.hasTeachingAssignments === true
  ) {
    return "teacher"
  }

  return "generic"
}

/** UI label for workspace badge. */
export function staffDashboardDisplayLabel(
  type: StaffDashboardType,
): string {
  switch (type) {
    case "principal":
      return "School head"
    case "teacher":
      return "Teacher"
    default:
      return "Staff"
  }
}
