/**
 * Module cards for the Generic staff dashboard.
 * Each card maps to an existing route + a permission code (same model as nav).
 *
 * Finance cards use lower `priority` so accountants see them first.
 */

export type ModuleCardCategory =
  | "finance"
  | "people"
  | "academic"
  | "operations"
  | "communication"
  | "system"

export type ModuleCardDef = {
  id: string
  title: string
  description: string
  href: string
  /** Primary permission required to show the card */
  permission: string
  /** If true, scoped grants (:own) do not satisfy this permission. */
  exactPermission?: boolean
  category: ModuleCardCategory
  /**
   * Sort key (lower first). Finance defaults lower when user has finance perms.
   * Base priority: finance 10–30, people 40+, academic 50+, ops 60+, etc.
   */
  priority: number
  /** Lucide icon name key used by the UI map */
  icon: ModuleCardIconKey
}

export type ModuleCardIconKey =
  | "students"
  | "parents"
  | "staff"
  | "attendance"
  | "staffAttendance"
  | "myAttendance"
  | "leave"
  | "timetable"
  | "exams"
  | "marks"
  | "results"
  | "fees"
  | "payments"
  | "refunds"
  | "accounts"
  | "store"
  | "transport"
  | "hostel"
  | "library"
  | "visitors"
  | "holidays"
  | "infrastructure"
  | "notifications"
  | "publications"
  | "users"
  | "roles"
  | "imports"
  | "settings"
  | "syllabus"
  | "diary"
  | "payroll"
  | "ai"
  | "academicYears"
  | "courses"

/**
 * Curated “home launcher” cards — not every nav leaf.
 * Prefer one entry point per module area.
 */
export const STAFF_MODULE_CARDS: ModuleCardDef[] = [
  // Finance (high priority for accountants)
  {
    id: "fee-insights",
    title: "Fee insights",
    description: "Expected, collected, overdue, and follow-up for school fees",
    href: "/fee-insights",
    permission: "student-fees:read",
    category: "finance",
    priority: 8,
    icon: "fees",
  },
  {
    id: "fee-payments",
    title: "Collect fees",
    description: "Record a payment when a parent pays at the counter",
    href: "/fee-payments",
    permission: "fee-payments:read",
    category: "finance",
    priority: 10,
    icon: "payments",
  },
  {
    id: "student-fees",
    title: "Student fees",
    description: "View fee dues and student fee accounts",
    href: "/student-fees",
    permission: "student-fees:read",
    category: "finance",
    priority: 12,
    icon: "fees",
  },
  {
    id: "fee-dues",
    title: "Fee dues",
    description: "Find a student, collect payment at the counter, or notify the parent",
    href: "/fee-dues",
    permission: "student-fees:read",
    category: "finance",
    priority: 11,
    icon: "fees",
  },
  {
    id: "fee-refunds",
    title: "Refunds",
    description: "Process and track fee refunds",
    href: "/fee-refunds",
    permission: "fee-refunds:read",
    category: "finance",
    priority: 14,
    icon: "refunds",
  },
  {
    id: "pocket-money",
    title: "Pocket money",
    description: "Parent deposits and cash handed to hostelers",
    href: "/pocket-money",
    permission: "pocket-money:read",
    category: "finance",
    priority: 15,
    icon: "fees",
  },
  {
    id: "accounts",
    title: "Accounts ledger",
    description: "School ledger and account transactions",
    href: "/accounts",
    permission: "accounts:read",
    category: "finance",
    priority: 16,
    icon: "accounts",
  },
  {
    id: "fee-heads",
    title: "Fee setup",
    description: "Fee heads, terms, and section fees",
    href: "/fee-heads",
    permission: "fee-heads:read",
    category: "finance",
    priority: 18,
    icon: "fees",
  },
  {
    id: "payroll-insights",
    title: "Payroll insights",
    description: "Package, cuts, bonuses, payable, and Salary ledger",
    href: "/payroll/insights",
    permission: "payroll:read",
    category: "finance",
    priority: 18,
    icon: "payroll",
  },
  {
    id: "payroll",
    title: "Payroll run",
    description: "Monthly salary run, cuts, bonuses, and ledger post",
    href: "/payroll/processing",
    permission: "payroll:read",
    category: "finance",
    priority: 20,
    icon: "payroll",
  },
  {
    id: "staff-salary",
    title: "Staff salary",
    description: "Set each teacher's monthly package",
    href: "/payroll/compensation",
    permission: "compensation:read",
    category: "finance",
    priority: 19,
    icon: "payroll",
  },

  // People
  {
    id: "students",
    title: "Students",
    description: "Admissions, profiles, and enrollments",
    href: "/students",
    permission: "students:read",
    category: "people",
    priority: 40,
    icon: "students",
  },
  {
    id: "parents",
    title: "Parents",
    description: "Parent records and links",
    href: "/parents",
    permission: "parents:read",
    category: "people",
    priority: 42,
    icon: "parents",
  },
  {
    id: "staff",
    title: "Staff",
    description: "Teachers and employee records",
    href: "/teachers",
    permission: "teachers:read",
    category: "people",
    priority: 44,
    icon: "staff",
  },
  {
    id: "attendance",
    title: "Student attendance",
    description: "Mark and review class attendance",
    href: "/attendance",
    permission: "attendance:read",
    category: "people",
    priority: 46,
    icon: "attendance",
  },
  {
    id: "my-attendance",
    title: "My attendance",
    description: "Check in and out, and view your own history",
    href: "/staff-attendance/me",
    permission: "staff-attendance:read:own",
    category: "people",
    priority: 47,
    icon: "myAttendance",
  },
  {
    id: "staff-attendance",
    title: "Employee attendance",
    description: "Check-in for every employee — teachers, office, and support staff",
    href: "/staff-attendance",
    permission: "staff-attendance:read",
    exactPermission: true,
    category: "people",
    priority: 48,
    icon: "staffAttendance",
  },
  {
    id: "leave",
    title: "Leave",
    description: "Leave requests and approvals",
    href: "/leave",
    permission: "leave:read",
    category: "people",
    priority: 50,
    icon: "leave",
  },

  // Academic
  {
    id: "timetable",
    title: "Timetable",
    description: "Class and staff timetable",
    href: "/timetable",
    permission: "timetable:read",
    category: "academic",
    priority: 52,
    icon: "timetable",
  },
  {
    id: "exams",
    title: "Exams",
    description: "Exam setup and schedules",
    href: "/exams",
    permission: "exams:read",
    category: "academic",
    priority: 54,
    icon: "exams",
  },
  {
    id: "marks",
    title: "Marks entry",
    description: "Enter and manage exam marks",
    href: "/marks-entry",
    permission: "marks:entry",
    category: "academic",
    priority: 56,
    icon: "marks",
  },
  {
    id: "results",
    title: "Results",
    description: "Publish and view results",
    href: "/results",
    permission: "results:read",
    category: "academic",
    priority: 58,
    icon: "results",
  },
  {
    id: "syllabus",
    title: "Syllabus",
    description: "Syllabus plans and progress",
    href: "/syllabus",
    permission: "syllabus:read",
    category: "academic",
    priority: 60,
    icon: "syllabus",
  },
  {
    id: "diary",
    title: "Student diary",
    description: "Class diary entries",
    href: "/diary",
    permission: "diary:read",
    category: "academic",
    priority: 62,
    icon: "diary",
  },
  {
    id: "courses",
    title: "Academic structure",
    description: "Courses, grades, and sections",
    href: "/courses",
    permission: "courses:read",
    category: "academic",
    priority: 64,
    icon: "courses",
  },
  {
    id: "academic-years",
    title: "Academic years",
    description: "Manage academic year cycles",
    href: "/academic-years",
    permission: "academic-years:read",
    category: "academic",
    priority: 66,
    icon: "academicYears",
  },

  // Operations
  {
    id: "store",
    title: "Store",
    description: "Products, kits, and store orders",
    href: "/store",
    permission: "store:read",
    category: "operations",
    priority: 70,
    icon: "store",
  },
  {
    id: "hostel",
    title: "Hostel",
    description: "Blocks, rooms, and allocations",
    href: "/hostel/blocks",
    permission: "hostel:read",
    category: "operations",
    priority: 72,
    icon: "hostel",
  },
  {
    id: "library",
    title: "Library",
    description: "Accession catalog, issue and return",
    href: "/library",
    permission: "library:read",
    category: "operations",
    priority: 73,
    icon: "library",
  },
  {
    id: "transport",
    title: "Transport",
    description: "Vehicles, routes, and assignments",
    href: "/transportation",
    permission: "transport:read",
    category: "operations",
    priority: 74,
    icon: "transport",
  },
  {
    id: "visitors",
    title: "Visitors",
    description: "Front-desk visitor management",
    href: "/visitors",
    permission: "visitors:read",
    category: "operations",
    priority: 76,
    icon: "visitors",
  },
  {
    id: "infrastructure",
    title: "Infrastructure",
    description: "Buildings and campus spaces",
    href: "/infrastructure",
    permission: "infrastructure:read",
    category: "operations",
    priority: 78,
    icon: "infrastructure",
  },
  {
    id: "holidays",
    title: "Holidays",
    description: "School holiday calendar",
    href: "/holidays",
    permission: "holidays:read",
    category: "operations",
    priority: 80,
    icon: "holidays",
  },

  // Communication
  {
    id: "notifications",
    title: "Notifications",
    description: "Send and track notifications",
    href: "/communications/notifications",
    permission: "communication-notifications:read",
    category: "communication",
    priority: 82,
    icon: "notifications",
  },
  {
    id: "publications",
    title: "Publications",
    description: "Circulars and publications",
    href: "/communications/publications",
    permission: "communication-publications:read",
    category: "communication",
    priority: 84,
    icon: "publications",
  },

  // System
  {
    id: "users",
    title: "Users",
    description: "School user accounts",
    href: "/users",
    permission: "users:read",
    category: "system",
    priority: 90,
    icon: "users",
  },
  {
    id: "roles",
    title: "Roles",
    description: "Roles and permissions",
    href: "/roles",
    permission: "roles:read",
    category: "system",
    priority: 92,
    icon: "roles",
  },
  {
    id: "imports",
    title: "Import data",
    description: "Bulk import students and staff",
    href: "/imports",
    permission: "imports:execute",
    category: "system",
    priority: 94,
    icon: "imports",
  },
  {
    id: "settings",
    title: "Settings",
    description: "School system settings",
    href: "/settings",
    permission: "settings:read",
    category: "system",
    priority: 96,
    icon: "settings",
  },
  {
    id: "zai",
    title: "AI assistant",
    description: "Ask questions about school data",
    href: "/zai",
    permission: "query-bot:ask",
    category: "system",
    priority: 98,
    icon: "ai",
  },
]

/**
 * True if the user has any finance-related permission (or admin:super).
 */
export function userHasFinanceFocus(
  hasPermission: (code: string) => boolean,
  allPermissionCodes?: Iterable<string>,
): boolean {
  if (hasPermission("admin:super")) return true
  if (hasPermission("fee-payments:read")) return true
  if (hasPermission("student-fees:read")) return true
  if (hasPermission("fee-refunds:read")) return true
  if (hasPermission("accounts:read")) return true
  if (hasPermission("payroll:read")) return true

  if (allPermissionCodes) {
    for (const code of allPermissionCodes) {
      if (
        code.startsWith("fee-") ||
        code.startsWith("accounts:") ||
        code.startsWith("payroll:") ||
        code.startsWith("transactions:") ||
        code.startsWith("salary-") ||
        code.startsWith("compensation:")
      ) {
        return true
      }
    }
  }
  return false
}

/**
 * Filter and sort module cards for the current user.
 * Finance-focused users get finance category cards first.
 */
export function getVisibleModuleCards(
  hasPermission: (code: string) => boolean,
  options?: {
    allPermissionCodes?: Iterable<string>
    isHrefEntitled?: (href: string) => boolean
    hasExactPermission?: (code: string) => boolean
  },
): ModuleCardDef[] {
  const financeFirst = userHasFinanceFocus(
    hasPermission,
    options?.allPermissionCodes,
  )

  const visible = STAFF_MODULE_CARDS.filter((card) => {
    const allowed = card.exactPermission
      ? (options?.hasExactPermission ?? hasPermission)(card.permission)
      : hasPermission(card.permission)
    return allowed && (options?.isHrefEntitled?.(card.href) ?? true)
  })

  return visible.sort((a, b) => {
    if (financeFirst) {
      const aFin = a.category === "finance" ? 0 : 1
      const bFin = b.category === "finance" ? 0 : 1
      if (aFin !== bFin) return aFin - bFin
    }
    if (a.priority !== b.priority) return a.priority - b.priority
    return a.title.localeCompare(b.title)
  })
}

export const CATEGORY_LABELS: Record<ModuleCardCategory, string> = {
  finance: "Finance",
  people: "People",
  academic: "Academic",
  operations: "Operations",
  communication: "Communication",
  system: "System",
}
