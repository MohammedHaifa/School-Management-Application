/**
 * Staff vs Parent product surfaces (#12).
 *
 * Dual users hold a staff role **and** the Parent role (or an explicit
 * `parent-portal:access` grant). UI toggles chrome/landing; APIs stay scoped
 * by RBAC / own-child rules.
 *
 * Important: `admin:super` must NOT imply parent surface. School Admin should
 * not see the Staff/Parent toggle unless they also have the Parent role.
 */

export type AppSurface = "staff" | "parent"

export type RoleLike = { id?: string; name?: string | null }

const STAFF_ROLE_HINTS = new Set([
  "School Admin",
  "Principal",
  "Head Master",
  "Headmaster",
  "Academic Coordinator",
  "Class Teacher",
  "Subject Teacher",
  "Accountant",
  "Receptionist / Clerk",
  "Receptionist",
  "Driver",
  "Transport Manager",
  "Librarian",
])

/**
 * Permission codes that imply a staff (non-parent-only) surface.
 * Do not include parent-portal codes or shared ones like dashboard:view —
 * the Parent role has dashboard:view for the parent home, which must not
 * turn a parent-only account into a dual Staff/Parent user.
 */
const STAFF_PERM_HINTS = [
  "admin:super",
  "students:read",
  "teachers:read",
  "attendance:mark",
  "attendance:read",
  "fee-payments:read",
  "fee-payments:collect",
  "exams:read",
  "marks:entry",
  "users:read",
  "roles:read",
  "leave:approve",
  "timetable:read",
  "store:read",
  "hostel:read",
  "transport:read",
  "library:read",
]

const PARENT_PORTAL_PERM = "parent-portal:access"

function roleNames(roles?: RoleLike[] | null): string[] {
  if (!roles?.length) return []
  return roles.map((r) => (r?.name || "").trim()).filter(Boolean)
}

/** Exact membership only — never expand admin:super / wildcards. */
function hasExactPermission(
  permissionCodes: Iterable<string> | Set<string> | null | undefined,
  code: string,
): boolean {
  if (!permissionCodes) return false
  if (permissionCodes instanceof Set) return permissionCodes.has(code)
  for (const c of permissionCodes) {
    if (c === code) return true
  }
  return false
}

/**
 * User can use parent portal surface.
 * Requires Parent role or an explicit parent-portal:access permission code
 * (not implied by admin:super).
 */
export function hasParentSurface(input: {
  roles?: RoleLike[] | null
  /** Exact permission codes from auth context (preferred) */
  permissionCodes?: Iterable<string> | Set<string> | null
  /**
   * @deprecated Prefer permissionCodes. If used, only trusted when it cannot
   * expand admin:super to parent-portal:access (we no longer call it for that).
   */
  hasPermission?: (code: string) => boolean
}): boolean {
  if (roleNames(input.roles).some((n) => n === "Parent")) return true
  // Exact grant only — School Admin with admin:super must not become dual-parent
  if (hasExactPermission(input.permissionCodes, PARENT_PORTAL_PERM)) return true
  return false
}

/**
 * User can use staff product surface (not parent-only).
 */
export function hasStaffSurface(input: {
  roles?: RoleLike[] | null
  permissionCodes?: Iterable<string> | Set<string> | null
  hasPermission?: (code: string) => boolean
}): boolean {
  const names = roleNames(input.roles)
  const nonParentRoles = names.filter((n) => n !== "Parent")
  if (nonParentRoles.some((n) => STAFF_ROLE_HINTS.has(n))) return true
  // Any non-Parent role name counts as staff-ish (custom roles)
  if (nonParentRoles.length > 0) return true
  // Parent-only: never staff, even if they also have dashboard:view
  if (names.includes("Parent") && nonParentRoles.length === 0) return false

  if (hasExactPermission(input.permissionCodes, "admin:super")) return true
  for (const code of STAFF_PERM_HINTS) {
    if (hasExactPermission(input.permissionCodes, code)) return true
  }

  // Legacy path for callers that only pass hasPermission (staff hints only)
  if (input.hasPermission) {
    if (input.hasPermission("admin:super")) return true
    for (const code of STAFF_PERM_HINTS) {
      if (input.hasPermission(code)) return true
    }
  }
  return false
}

export function isDualSurfaceUser(input: {
  roles?: RoleLike[] | null
  permissionCodes?: Iterable<string> | Set<string> | null
  hasPermission?: (code: string) => boolean
}): boolean {
  return hasParentSurface(input) && hasStaffSurface(input)
}

/**
 * Post-login path for tenant users.
 * Dual-role: prefer last mode (caller passes preferred), default staff.
 */
export function resolvePostLoginPath(input: {
  roles?: RoleLike[] | null
  /** Preferred surface for dual users (from storage) */
  preferredSurface?: AppSurface | null
}): string {
  const parent = hasParentSurface({ roles: input.roles })
  const staff = hasStaffSurface({ roles: input.roles })

  if (parent && staff) {
    const mode = input.preferredSurface === "parent" ? "parent" : "staff"
    return mode === "parent" ? "/parent-portal" : "/dashboard"
  }
  if (parent) return "/parent-portal"
  return "/dashboard"
}

export const SURFACE_STORAGE_KEY = "app-surface-mode"
