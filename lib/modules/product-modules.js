/**
 * Product-module catalog (source of truth).
 * Optional SKUs a company can entitle per tenant.
 * Keep in sync with nav groups and API prefixes. Store is /store + /api/store only.
 */

export const OPTIONAL_MODULE_KEYS = [
  "fees",
  "store",
  "transport",
  "hostel",
  "library",
  "payroll",
  "visitors",
  "infrastructure",
]

/** @type {import('./product-modules').ProductModuleDef[]} */
export const PRODUCT_MODULES = [
  {
    key: "fees",
    label: "Fees & ledger",
    description: "Fee heads, student fees, collections, refunds, pocket money, and accounts ledger",
    category: "finance",
    navGroupTitles: ["Finance"],
    routePrefixes: [
      "/fee-insights",
      "/fee-heads",
      "/section-fees",
      "/student-fees",
      "/fee-dues",
      "/fee-payments",
      "/fee-refunds",
      "/pocket-money",
      "/accounts",
    ],
    apiPrefixes: [
      "/api/fees",
      "/api/fee-heads",
      "/api/fee-payments",
      "/api/fee-refunds",
      "/api/section-fees",
      "/api/student-fees",
      "/api/pocket-money",
      "/api/accounts",
    ],
    rbacModules: [
      "fee_heads",
      "fee_terms",
      "section_fees",
      "student_fees",
      "fee_payments",
      "fee_refunds",
      "pocket_money",
      "accounts",
      "transactions",
    ],
    parentRoutePrefixes: ["/parent-portal/fees"],
    parentApiPrefixes: ["/api/parent/fees", "/api/parent/pocket-money"],
    zaiTools: ["fee_payments_above_amount", "pending_fees_for_student", "fees_this_month"],
    notificationModules: ["fee"],
  },
  {
    key: "store",
    label: "Store",
    description: "School store, kits, orders, dues, and stock",
    category: "operations",
    navGroupTitles: ["Store"],
    routePrefixes: ["/store"],
    apiPrefixes: ["/api/store"],
    rbacModules: ["store"],
    parentRoutePrefixes: ["/parent-portal/store"],
    parentApiPrefixes: ["/api/parent/store"],
    zaiTools: [],
    notificationModules: ["store"],
  },
  {
    key: "transport",
    label: "Transportation",
    description: "Vehicles, drivers, pickup points, and student assignments",
    category: "operations",
    navGroupTitles: ["Transportation"],
    routePrefixes: ["/transportation"],
    apiPrefixes: ["/api/transportation"],
    rbacModules: ["transport"],
    parentRoutePrefixes: ["/parent-portal/transport"],
    parentApiPrefixes: ["/api/parent/transport"],
    zaiTools: ["transport_assignments"],
    notificationModules: ["transport"],
  },
  {
    key: "hostel",
    label: "Hostel",
    description: "Blocks, rooms, staff assignments, and student allocations",
    category: "operations",
    navGroupTitles: ["Hostel Management"],
    routePrefixes: ["/hostel"],
    apiPrefixes: ["/api/hostel"],
    rbacModules: ["hostel"],
    parentRoutePrefixes: [],
    parentApiPrefixes: [],
    zaiTools: [],
    notificationModules: [],
  },
  {
    key: "library",
    label: "Library",
    description: "Accession catalog, issue and return, overdue list",
    category: "operations",
    navGroupTitles: ["Library"],
    routePrefixes: ["/library"],
    apiPrefixes: ["/api/library"],
    rbacModules: ["library"],
    parentRoutePrefixes: [],
    parentApiPrefixes: [],
    zaiTools: [],
    notificationModules: ["library"],
  },
  {
    key: "payroll",
    label: "Payroll",
    description: "Salary heads, staff packages, and monthly payroll run",
    category: "finance",
    navGroupTitles: [],
    routePrefixes: ["/payroll"],
    apiPrefixes: ["/api/payroll"],
    rbacModules: ["payroll", "salary_components", "compensation"],
    parentRoutePrefixes: [],
    parentApiPrefixes: [],
    zaiTools: [],
    notificationModules: [],
  },
  {
    key: "visitors",
    label: "Visitors",
    description: "Front-desk visitor log and purposes",
    category: "campus",
    navGroupTitles: [],
    routePrefixes: ["/visitors"],
    apiPrefixes: ["/api/visitors", "/api/visitor-purposes", "/api/visitor-notifications"],
    rbacModules: ["visitors"],
    parentRoutePrefixes: [],
    parentApiPrefixes: [],
    zaiTools: [],
    notificationModules: [],
  },
  {
    key: "infrastructure",
    label: "Infrastructure",
    description: "Buildings, floors, and campus rooms",
    category: "campus",
    navGroupTitles: [],
    routePrefixes: ["/infrastructure"],
    apiPrefixes: ["/api/buildings", "/api/floors", "/api/rooms"],
    rbacModules: ["infrastructure"],
    parentRoutePrefixes: [],
    parentApiPrefixes: [],
    zaiTools: [],
    notificationModules: [],
  },
]

export function isOptionalModuleKey(key) {
  return OPTIONAL_MODULE_KEYS.includes(key)
}

export function matchesPrefix(pathname, prefixes) {
  if (!pathname || !prefixes?.length) return false
  let path = String(pathname).split("?")[0]
  try {
    if (path.startsWith("http://") || path.startsWith("https://")) {
      path = new URL(path).pathname
    }
  } catch {
    // keep as-is
  }
  return prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
}

export function findModuleByRoute(pathname) {
  return (
    PRODUCT_MODULES.find(
      (mod) =>
        matchesPrefix(pathname, mod.routePrefixes) ||
        matchesPrefix(pathname, mod.parentRoutePrefixes),
    ) || null
  )
}

export function findModuleByApiPath(pathname) {
  return (
    PRODUCT_MODULES.find(
      (mod) =>
        matchesPrefix(pathname, mod.apiPrefixes) ||
        matchesPrefix(pathname, mod.parentApiPrefixes),
    ) || null
  )
}

export function findModuleByZaiTool(toolName) {
  return PRODUCT_MODULES.find((mod) => mod.zaiTools.includes(toolName)) || null
}

export function findModuleByNotification(moduleName) {
  return PRODUCT_MODULES.find((mod) => mod.notificationModules.includes(moduleName)) || null
}

export function publicCatalog() {
  return PRODUCT_MODULES.map((mod) => ({
    key: mod.key,
    label: mod.label,
    description: mod.description,
    category: mod.category,
    tier: "optional",
  }))
}
