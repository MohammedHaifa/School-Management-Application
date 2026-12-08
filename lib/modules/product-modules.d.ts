export type ProductModuleKey =
  | "fees"
  | "store"
  | "transport"
  | "hostel"
  | "library"
  | "payroll"
  | "visitors"
  | "infrastructure"

export type ProductModuleCategory = "finance" | "operations" | "campus"

export type ProductModuleDef = {
  key: ProductModuleKey
  label: string
  description: string
  category: ProductModuleCategory
  navGroupTitles: string[]
  routePrefixes: string[]
  apiPrefixes: string[]
  rbacModules: string[]
  parentRoutePrefixes: string[]
  parentApiPrefixes: string[]
  zaiTools: string[]
  notificationModules: string[]
}

export type PublicCatalogItem = {
  key: ProductModuleKey
  label: string
  description: string
  category: ProductModuleCategory
  tier: "optional"
}

export const OPTIONAL_MODULE_KEYS: ProductModuleKey[]
export const PRODUCT_MODULES: ProductModuleDef[]

export function isOptionalModuleKey(key: string): key is ProductModuleKey
export function matchesPrefix(pathname: string | null | undefined, prefixes: string[]): boolean
export function findModuleByRoute(pathname: string | null | undefined): ProductModuleDef | null
export function findModuleByApiPath(pathname: string | null | undefined): ProductModuleDef | null
export function findModuleByZaiTool(toolName: string): ProductModuleDef | null
export function findModuleByNotification(moduleName: string): ProductModuleDef | null
export function publicCatalog(): PublicCatalogItem[]
