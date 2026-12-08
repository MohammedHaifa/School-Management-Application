"use client"

import { useAuthStore } from "@/stores/auth-store"
import { usePermissionStore } from "@/stores/permission-store"
import { useSurfaceStore } from "@/stores/surface-store"
import { usePathname, useSearchParams } from "next/navigation"
import { isDualSurfaceUser } from "@/lib/auth/surface-mode"
import type React from "react"
import {
  LayoutDashboard,
  Building2,
  Users,
  GraduationCap,
  BookOpen,
  Layers,
  ClipboardList,
  Calendar,
  CalendarClock,
  ClipboardCheck,
  FileText,
  DollarSign,
  Receipt,
  CreditCard,
  Store,
  BookCheck,
  Bus,
  MapPin,
  Route,
  DoorOpen,
  CalendarDays,
  Tag,
  Clock,
  Upload,
  Bell,
  Inbox,
  History,
  FileEdit,
  Zap,
  FileType,
  Trophy,
  Bot,
  CalendarRange,
  LayoutGrid,
  LibraryBig,
  BookUser,
  UsersRound,
  BriefcaseBusiness,
  UserRoundCog,
  CalendarOff,
  Wallet,
  WalletCards,
  ListChecks,
  Clock3,
  ChartColumn,
  PanelsTopLeft,
  FileCheck2,
  ListTree,
  CalendarCheck2,
  ClipboardPenLine,
  ChartNoAxesCombined,
  Landmark,
  Network,
  Tags,
  ReceiptText,
  BadgeIndianRupee,
  CircleAlert,
  Undo2,
  TrendingUp,
  TrendingDown,
  BookOpenCheck,
  NotebookPen,
  Milestone,
  Warehouse,
  Package,
  Boxes,
  PackageOpen,
  ShoppingCart,
  Truck,
  BusFront,
  Handshake,
  Building,
  BedDouble,
  KeyRound,
  School,
  Blocks,
  ContactRound,
  CalendarHeart,
  MessagesSquare,
  Megaphone,
  PanelTop,
  Workflow,
  FileType2,
  ShieldCheck,
  UserCog,
  Contact,
  ScrollText,
  Settings2,
  FileUp,
  SlidersHorizontal,
} from "lucide-react"

export interface NavItem {
  title: string
  href: string
  icon: React.ElementType
  badge?: string
  permission?: string
  /** Shown when the user has any one of these permissions. */
  anyPermissions?: string[]
  /** If true, scoped grants (:own) do not satisfy this permission. */
  exactPermission?: boolean
}

export function navItemAllowed(
  item: NavItem,
  hasPermission: (code: string) => boolean,
  hasExactPermission: (code: string) => boolean,
) {
  const codes = item.anyPermissions?.length ? item.anyPermissions : item.permission ? [item.permission] : []
  if (!codes.length) return true
  const check = item.exactPermission ? hasExactPermission : hasPermission
  return codes.some((code) => check(code))
}

export interface NavGroup {
  title: string
  icon?: React.ElementType
  items: NavItem[]
}

// ─────────────────────────────────────────────────────────────────────
// Company Portal (super-admin managing multiple tenants)
// ─────────────────────────────────────────────────────────────────────
const companyNavGroups: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard, permission: "dashboard:view" },
    ],
  },
  {
    title: "Management",
    items: [
      { title: "Tenants", href: "/tenants", icon: Building2, permission: "tenants:read" },
      { title: "Corporates", href: "/corporates", icon: Network, permission: "tenants:read" },
      { title: "Billing", href: "/billing", icon: Wallet, permission: "tenants:read" },
      { title: "Referrals", href: "/referrals", icon: Handshake, permission: "tenants:read" },
      { title: "Company Users", href: "/company-users", icon: Users, permission: "users:read" },
      { title: "Curriculum", href: "/curriculum", icon: LibraryBig, permission: "tenants:read" },
      { title: "Textbooks", href: "/textbooks", icon: BookOpen, permission: "tenants:read" },
      { title: "Walkthroughs", href: "/walkthroughs", icon: CalendarCheck2, permission: "tenants:read" },
    ],
  },
]

// ─────────────────────────────────────────────────────────────────────
// Staff / Admin (tenant-level: teachers, admins, management)
// ─────────────────────────────────────────────────────────────────────
const staffNavGroups: NavGroup[] = [
  {
    title: "Overview",
    icon: LayoutDashboard,
    items: [
      { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard, permission: "dashboard:view" },
      // Full-screen ZAI workspace (floating FAB is always available too)
      { title: "AI Assistant", href: "/zai", icon: Bot, permission: "query-bot:ask" },
    ],
  },
  {
    title: "Academic Setup",
    icon: GraduationCap,
    items: [
      { title: "Academic Years", href: "/academic-years", icon: CalendarRange, permission: "academic-years:read" },
      { title: "Promote students", href: "/academic-years/promote", icon: TrendingUp, permission: "students:promote" },
      { title: "Academic Structure", href: "/courses", icon: BookOpen, permission: "courses:read" },
      { title: "Subjects", href: "/subjects", icon: LibraryBig, permission: "subjects:read" },
      { title: "Syllabus", href: "/syllabus", icon: BookOpenCheck, permission: "syllabus:read" },
      { title: "Student Diary", href: "/diary", icon: NotebookPen, permission: "diary:read" },
      { title: "Weekly milestones", href: "/milestones", icon: Milestone, permission: "milestones:read" },
      { title: "Staff Curriculum", href: "/staff-curriculum", icon: BookUser, permission: "teachers:read" },
    ],
  },
  {
    title: "Student Management",
    icon: Users,
    items: [
      { title: "Students", href: "/students", icon: GraduationCap, permission: "students:read" },
      { title: "Parents", href: "/parents", icon: UsersRound, permission: "parents:read" },
    ],
  },
  {
    title: "Faculty & Staff",
    icon: BriefcaseBusiness,
    items: [
      { title: "Staff", href: "/teachers", icon: UserRoundCog, permission: "teachers:read" },
      { title: "My Attendance", href: "/staff-attendance/me", icon: Clock3, permission: "staff-attendance:read:own" },
      { title: "Employee Attendance", href: "/staff-attendance", icon: ClipboardCheck, permission: "staff-attendance:read", exactPermission: true },
      { title: "Leave Management", href: "/leave", icon: CalendarOff, permission: "leave:read" },
      { title: "Payroll Insights", href: "/payroll/insights", icon: ChartColumn, permission: "payroll:read" },
      { title: "Salary Heads", href: "/payroll/salary-components", icon: ListChecks, permission: "salary-components:read" },
      { title: "Staff Salary", href: "/payroll/compensation", icon: BadgeIndianRupee, permission: "compensation:read" },
      { title: "Payroll Run", href: "/payroll/processing", icon: WalletCards, permission: "payroll:read" },
    ],
  },
  {
    title: "Attendance",
    icon: ClipboardCheck,
    items: [
      { title: "Mark Attendance", href: "/attendance", icon: ListChecks, permission: "attendance:read" },
    ],
  },
  {
    title: "Timetable",
    icon: CalendarClock,
    items: [
      { title: "Timetable", href: "/timetable", icon: CalendarDays, permission: "timetable:read" },
      // Periods are managed inside Timetable Structures (no standalone nav item)
      { title: "Timetable Structures", href: "/timetable-structures", icon: PanelsTopLeft, permission: "timetable-structures:read" },
    ],
  },
  {
    title: "Examinations",
    icon: FileCheck2,
    items: [
      { title: "Exams", href: "/exams", icon: FileText, permission: "exams:read" },
      { title: "Exam Schedule", href: "/exam-schedules", icon: CalendarCheck2, permission: "exam-schedules:read" },
      { title: "Marks Entry", href: "/marks-entry", icon: ClipboardPenLine, permission: "marks:entry" },
      { title: "Results", href: "/results", icon: ChartNoAxesCombined, permission: "results:read" },
    ],
  },
  {
    title: "Finance",
    icon: Landmark,
    items: [
      { title: "Finance", href: "/finance", icon: Landmark, anyPermissions: ["student-fees:read", "accounts:read"], exactPermission: true },
      { title: "Fee Insights", href: "/fee-insights", icon: ChartColumn, permission: "student-fees:read" },
      { title: "Fee Heads", href: "/fee-heads", icon: Tags, permission: "fee-heads:read" },
      { title: "Section Fees", href: "/section-fees", icon: ReceiptText, permission: "section-fees:read" },
      { title: "Student Fees", href: "/student-fees", icon: BadgeIndianRupee, permission: "student-fees:read" },
      { title: "Fee Dues", href: "/fee-dues", icon: CircleAlert, permission: "student-fees:read" },
      { title: "Collect Fees", href: "/fee-payments", icon: CreditCard, permission: "fee-payments:read" },
      { title: "Refunds", href: "/fee-refunds", icon: Undo2, permission: "fee-refunds:read" },
      { title: "Pocket Money", href: "/pocket-money", icon: Wallet, permission: "pocket-money:read" },
      { title: "Ledger", href: "/accounts", icon: BookOpenCheck, permission: "accounts:read" },
    ],
  },
  {
    title: "Store",
    icon: Warehouse,
    items: [
      { title: "Store", href: "/store", icon: Store, permission: "store:read" },
    ],
  },
  {
    title: "Transportation",
    icon: BusFront,
    items: [
      { title: "My roster", href: "/transportation/my-roster", icon: ClipboardList, permission: "transport:read" },
      { title: "Vehicle Categories", href: "/transportation/vehicle-categories", icon: Boxes, permission: "transport:read" },
      { title: "Vehicles", href: "/transportation/vehicles", icon: Bus, permission: "transport:read" },
      { title: "Pickup Points", href: "/transportation/pickup-points", icon: MapPin, permission: "transport:read" },
      ...(process.env.NEXT_PUBLIC_TRANSPORT_ROUTES_ENABLED === "true"
        ? [{ title: "Routes", href: "/transportation/routes", icon: Route, permission: "transport:read" }]
        : []),
      { title: "Transport fees", href: "/transportation/fees", icon: BadgeIndianRupee, permission: "transport:read" },
      { title: "Transport Assignments", href: "/transportation/assignments", icon: Users, permission: "transport:assign" },
    ],
  },
  {
    title: "Hostel Management",
    icon: Building2,
    items: [
      { title: "Hostel Blocks", href: "/hostel/blocks", icon: Building, permission: "hostel:read" },
      { title: "Room Types", href: "/hostel/room-types", icon: Tag, permission: "hostel:read" },
      { title: "Rooms", href: "/hostel/rooms", icon: BedDouble, permission: "hostel:read" },
      { title: "Sections", href: "/hostel/sections", icon: Layers, permission: "hostel:read" },
      { title: "Staff Assignments", href: "/hostel/staff", icon: UserRoundCog, permission: "hostel:read" },
      { title: "Student Allocations", href: "/hostel/allocations", icon: KeyRound, permission: "hostel:allocate" },
    ],
  },
  {
    title: "Library",
    icon: LibraryBig,
    items: [
      { title: "Desk", href: "/library", icon: BookOpen, permission: "library:read" },
      { title: "Catalog", href: "/library/catalog", icon: BookOpen, permission: "library:read" },
      { title: "Issues", href: "/library/issues", icon: ClipboardList, permission: "library:read" },
      { title: "Reports", href: "/library/reports", icon: FileText, permission: "library:read" },
    ],
  },
  {
    title: "Campus Operations",
    icon: School,
    items: [
      { title: "Infrastructure", href: "/infrastructure", icon: Blocks, permission: "infrastructure:read" },
      { title: "Visitors", href: "/visitors", icon: ContactRound, permission: "visitors:read" },
      { title: "Holidays", href: "/holidays", icon: CalendarHeart, permission: "holidays:read" },
    ],
  },
  {
    title: "Communication",
    icon: MessagesSquare,
    items: [
      // Prefer :read for list/nav visibility; compose/manage actions are gated on the API + page.
      { title: "Notifications", href: "/communications/notifications", icon: Bell, permission: "communication-notifications:read" },
      { title: "Publications", href: "/communications/publications", icon: Megaphone, permission: "communication-publications:read" },
      { title: "Automation", href: "/communications/automation", icon: Workflow, permission: "communication-automation:manage" },
      { title: "Templates", href: "/communications/automation/templates", icon: FileType2, permission: "communication-templates:manage" },
    ],
  },
  {
    title: "Identity & Access",
    icon: ShieldCheck,
    items: [
      { title: "Users", href: "/users", icon: UserCog, permission: "users:read" },
      { title: "Roles", href: "/roles", icon: Contact, permission: "roles:read" },
    ],
  },
  {
    title: "System",
    icon: Settings2,
    items: [
      { title: "System Grouping", href: "/settings", icon: Settings2, permission: "settings:read" },
      { title: "Import Data", href: "/imports", icon: FileUp, permission: "imports:execute" },
    ],
  },
]

// ─────────────────────────────────────────────────────────────────────
// Parent Portal (minimal, child-focused navigation)
// ─────────────────────────────────────────────────────────────────────
const parentNavGroups: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { title: "Dashboard", href: "/parent-portal", icon: LayoutDashboard },
      { title: "AI Assistant", href: "/zai", icon: Bot },
    ],
  },
  {
    title: "My Children",
    items: [
      { title: "Attendance", href: "/parent-portal/attendance", icon: ClipboardCheck },
      { title: "Results", href: "/parent-portal/results", icon: Trophy },
      { title: "Timetable", href: "/parent-portal/timetable", icon: CalendarDays },
      { title: "Transport", href: "/parent-portal/transport", icon: Bus },
      { title: "Diary", href: "/parent-portal/diary", icon: NotebookPen },
      { title: "Syllabus", href: "/parent-portal/syllabus", icon: BookOpenCheck },
      { title: "This week", href: "/parent-portal/milestones", icon: Milestone },
    ],
  },
  {
    title: "Finance",
    items: [
      { title: "Fees", href: "/parent-portal/fees", icon: DollarSign },
      { title: "Store", href: "/parent-portal/store", icon: Store },
    ],
  },
  {
    title: "Leave",
    items: [
      { title: "Leave", href: "/parent-portal/leave", icon: CalendarClock },
    ],
  },
  {
    title: "Communication",
    items: [
      { title: "Inbox", href: "/parent-portal/communications", icon: Inbox },
    ],
  },
]

// ─────────────────────────────────────────────────────────────────────
// Registry
// ─────────────────────────────────────────────────────────────────────
export const NAV_REGISTRY: Record<string, NavGroup[]> = {
  company: companyNavGroups,
  staff: staffNavGroups,
  parent: parentNavGroups,
}

// ─────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────
interface UserRole { id: string; name: string }

function hasRole(user: { roles?: UserRole[]; userType?: string } | null, roleName: string): boolean {
  return user?.roles?.some((r) => r.name === roleName) ?? false
}

function staffNav(corporateAdminId?: string | null): NavGroup[] {
  if (!corporateAdminId) return NAV_REGISTRY.staff
  return NAV_REGISTRY.staff.map((group) => {
    if (group.title !== "Overview") return group
    if (group.items.some((item) => item.href === "/master")) return group
    const items = [...group.items]
    const dashboardAt = items.findIndex((item) => item.href === "/dashboard")
    items.splice(dashboardAt >= 0 ? dashboardAt + 1 : items.length, 0, {
      title: "Master Dashboard",
      href: "/master",
      icon: ChartNoAxesCombined,
      permission: "dashboard:view",
    })
    return { ...group, items }
  })
}

// ─────────────────────────────────────────────────────────────────────
// Hook
// ─────────────────────────────────────────────────────────────────────
export function useNavGroups(): NavGroup[] {
  const user = useAuthStore((s) => s.user) as {
    roles?: UserRole[]
    userType?: string
    corporateAdminId?: string | null
  } | null
  const permissionRoles = usePermissionStore((s) => s.roles)
  const loadedUserId = usePermissionStore((s) => s.loadedUserId)
  const pathname = usePathname()
  const searchParams = useSearchParams()
  // #15 staff deep-link: /student-dashboard/...?from=staff
  const fromStaff = searchParams?.get("from") === "staff"
  // #12 dual staff+parent surface preference
  const surfaceMode = useSurfaceStore((s) => s.mode)

  // Subscribe to isLoaded so we re-render when permissions load, but read
  // permissions imperatively via getState() to avoid creating a new value
  // on every snapshot (which would cause an infinite loop).
  const isLoaded = usePermissionStore((s) => s.isLoaded)

  const currentUserId = user?.id || (user as { userId?: string } | null)?.userId
  const rolesBelongToCurrentUser = Boolean(currentUserId && loadedUserId === currentUserId)
  const rolesForSurface = (rolesBelongToCurrentUser && permissionRoles?.length
    ? permissionRoles.map((r) => ({ id: r.id, name: r.name }))
    : user?.roles) as UserRole[] | undefined

  const corporateAdminId = user?.corporateAdminId

  // Company chrome follows the signed-in user, not the host flag.
  if (user?.userType === "company") return NAV_REGISTRY.company

  // #15 — staff opened Student Dashboard: keep staff chrome even if dual-role parent
  if (pathname?.startsWith("/student-dashboard") && fromStaff) {
    return staffNav(corporateAdminId)
  }

  // Exact permission codes only — admin:super must not invent a Parent surface
  const permissionCodes = isLoaded
    ? usePermissionStore.getState().permissions
    : undefined

  const dual =
    isDualSurfaceUser({
      roles: rolesForSurface,
      permissionCodes,
    }) ||
    // Before permissions load, still detect dual from roles alone (Parent + staff role)
    isDualSurfaceUser({ roles: rolesForSurface })

  // #12 — Dual users: chrome follows Staff / Parent toggle (not Parent-first forever)
  if (dual) {
    if (surfaceMode === "parent") return NAV_REGISTRY.parent
    return staffNav(corporateAdminId)
  }

  // Single-surface parent
  if (hasRole(user, "Parent") || hasRole({ roles: rolesForSurface }, "Parent")) {
    return NAV_REGISTRY.parent
  }

  if (isLoaded && usePermissionStore.getState().permissions.has("parent-portal:access")) {
    return NAV_REGISTRY.parent
  }

  if (pathname?.startsWith("/parent-portal")) return NAV_REGISTRY.parent
  if (pathname?.startsWith("/student-dashboard")) {
    if (isLoaded && usePermissionStore.getState().permissions.has("parent-portal:access")) {
      return NAV_REGISTRY.parent
    }
  }

  return staffNav(corporateAdminId)
}

// Re-export for use in login redirect
export { hasRole }
