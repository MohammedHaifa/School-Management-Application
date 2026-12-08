"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { moduleDashboardHref } from "@/lib/dashboard/module-insights"
import { motion, AnimatePresence } from "framer-motion"
import { ChevronDown, LayoutDashboard, Search, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { usePermissionStore } from "@/stores/permission-store"
import { useNavGroups, NAV_REGISTRY, navItemAllowed, type NavGroup, type NavItem } from "@/hooks/use-nav-groups"
import { useTranslations } from "@/lib/i18n/use-translations"
import { NavGradientIcon, resolveNavTone } from "./nav-icon"

const STORAGE_KEY = "sidebar-nav-expanded-v1"

interface SidebarNavProps {
  collapsed?: boolean
}

function isItemActive(pathname: string, href: string, siblingHrefs: string[] = []) {
  if (pathname === href) return true
  if (!pathname.startsWith(`${href}/`)) return false
  return !siblingHrefs.some(
    (other) =>
      other !== href &&
      other.length > href.length &&
      (pathname === other || pathname.startsWith(`${other}/`)),
  )
}

function isGroupActive(group: NavGroup, pathname: string) {
  const hrefs = group.items.map((item) => item.href)
  return pathname === moduleDashboardHref(group.title) || group.items.some((item) => isItemActive(pathname, item.href, hrefs))
}

function readStoredExpanded(): string[] | null {
  if (typeof window === "undefined") return null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : null
  } catch {
    return null
  }
}

function writeStoredExpanded(titles: string[]) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(titles))
  } catch {
    // ignore quota / private mode
  }
}

function NavLink({
  item,
  pathname,
  collapsed,
  nested,
  groupTitle,
  label,
  siblingHrefs = [],
}: {
  item: NavItem
  pathname: string
  collapsed: boolean
  nested?: boolean
  groupTitle?: string
  label: string
  siblingHrefs?: string[]
}) {
  const isActive = isItemActive(pathname, item.href, siblingHrefs)
  const tone = resolveNavTone(groupTitle, item.href)

  return (
    <Link
      href={item.href}
      title={collapsed ? label : undefined}
      className={cn(
        "group relative flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-all duration-200",
        collapsed && "justify-center px-0",
        nested && !collapsed && "ps-8",
        isActive
          ? "bg-primary text-primary-foreground shadow-sm"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
      )}
    >
      {isActive && (
        <motion.div
          layoutId="activeNav"
          className="absolute inset-0 rounded-xl bg-primary"
          transition={{ type: "spring", stiffness: 350, damping: 30 }}
        />
      )}
      <NavGradientIcon icon={item.icon} tone={tone} active={isActive} />
      {!collapsed && <span className="relative z-10 truncate">{label}</span>}
      {!collapsed && item.badge && (
        <span className="relative z-10 ms-auto rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
          {item.badge}
        </span>
      )}
    </Link>
  )
}

export function SidebarNav({ collapsed = false }: SidebarNavProps) {
  const pathname = usePathname()
  const navGroups = useNavGroups()
  const hasPermission = usePermissionStore((s) => s.hasPermission)
  const hasExactPermission = usePermissionStore((s) => s.hasExactPermission)
  const isHrefEntitled = usePermissionStore((s) => s.isHrefEntitled)
  const isLoaded = usePermissionStore((s) => s.isLoaded)
  const t = useTranslations()
  const [query, setQuery] = useState("")

  const groupLabel = useCallback(
    (title: string) => t(`nav.groups.${title}`),
    [t],
  )
  const itemLabel = useCallback(
    (title: string) => t(`nav.items.${title}`),
    [t],
  )

  const visibleGroups = useMemo(() => {
    if (!isLoaded) return navGroups
    return navGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => navItemAllowed(item, hasPermission, hasExactPermission) && isHrefEntitled(item.href)),
      }))
      .filter((group) => group.items.length > 0)
  }, [isLoaded, navGroups, hasPermission, hasExactPermission, isHrefEntitled])

  const finalGroups = useMemo((): NavGroup[] => {
    if (!isLoaded || visibleGroups.length > 0) return visibleGroups

    const permissions = usePermissionStore.getState().permissions
    if (permissions.has("parent-portal:access")) return NAV_REGISTRY.parent

    return [
      {
        title: "Overview",
        items: [
          {
            title: "Dashboard",
            href: "/dashboard",
            icon: LayoutDashboard,
            badge: undefined,
          },
        ],
      },
    ]
  }, [isLoaded, visibleGroups])

  const normalizedQuery = query.trim().toLowerCase()
  const isSearching = normalizedQuery.length > 0

  const filteredGroups = useMemo((): NavGroup[] => {
    if (!isSearching) return finalGroups

    return finalGroups
      .map((group) => {
        const translatedGroup = groupLabel(group.title)
        const groupMatch =
          group.title.toLowerCase().includes(normalizedQuery) ||
          translatedGroup.toLowerCase().includes(normalizedQuery)
        const items = groupMatch
          ? group.items
          : group.items.filter((item) => {
              const translatedItem = itemLabel(item.title)
              return (
                item.title.toLowerCase().includes(normalizedQuery) ||
                translatedItem.toLowerCase().includes(normalizedQuery) ||
                item.href.toLowerCase().includes(normalizedQuery)
              )
            })
        return { ...group, items }
      })
      .filter((group) => group.items.length > 0)
  }, [finalGroups, groupLabel, isSearching, itemLabel, normalizedQuery])

  const activeGroupTitles = useMemo(
    () => finalGroups.filter((g) => isGroupActive(g, pathname)).map((g) => g.title),
    [finalGroups, pathname],
  )

  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const stored = readStoredExpanded()
    if (stored && stored.length > 0) return new Set(stored)
    return new Set(activeGroupTitles)
  })

  useEffect(() => {
    if (activeGroupTitles.length === 0) return
    setExpanded((prev) => {
      let changed = false
      const next = new Set(prev)
      for (const t of activeGroupTitles) {
        if (!next.has(t)) {
          next.add(t)
          changed = true
        }
      }
      if (changed) writeStoredExpanded([...next])
      return changed ? next : prev
    })
  }, [activeGroupTitles])

  // While searching, force-expand matching modules so results are visible
  useEffect(() => {
    if (!isSearching) return
    setExpanded((prev) => {
      const next = new Set(prev)
      for (const g of filteredGroups) next.add(g.title)
      return next
    })
  }, [isSearching, filteredGroups])

  const toggleGroup = useCallback((title: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(title)) next.delete(title)
      else next.add(title)
      writeStoredExpanded([...next])
      return next
    })
  }, [])

  // Icon rail: flat list (no search field — use expanded sidebar)
  if (collapsed) {
    return (
      <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-4 scrollbar-thin">
        {finalGroups.flatMap((group) =>
          [...((group.title !== "Finance" || group.items.some(item => item.href === "/fee-insights")) && moduleDashboardHref(group.title) ? [{ title: group.title, href: moduleDashboardHref(group.title)!, icon: LayoutDashboard }] : []), ...group.items].map((item) => (
            <NavLink
              key={item.href}
              item={item}
              pathname={pathname}
              collapsed
              groupTitle={group.title}
              label={item.href.startsWith("/insights/") ? groupLabel(item.title) : itemLabel(item.title)}
              siblingHrefs={group.items.map((entry) => entry.href)}
            />
          )),
        )}
      </nav>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Search */}
      <div className="shrink-0 border-b border-sidebar-border px-3 py-3">
        <div className="relative">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("")
            }}
            placeholder={t("nav.searchPlaceholder")}
            aria-label={t("nav.searchAria")}
            className="h-9 border-border/60 bg-background/80 ps-8 pe-8 text-sm shadow-none focus-visible:ring-1"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute end-2 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label={t("nav.clearSearch")}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <nav className="flex-1 space-y-2 overflow-y-auto px-3 py-3 scrollbar-thin">
        {filteredGroups.length === 0 && (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">
            {t("nav.noMatches", { query: query.trim() })}
          </p>
        )}

        {filteredGroups.map((group) => {
          const dashboardHref = group.title === "Finance"
            ? (group.items.some((item) => item.href === "/finance") ? "/finance" : undefined)
            : moduleDashboardHref(group.title)
          const multi = group.items.length > 1 || !!dashboardHref
          const GroupIcon = group.icon
          // While searching, always show children of matching groups
          const open = isSearching || !multi || expanded.has(group.title)
          const dashboardActive = Boolean(
            dashboardHref && (pathname === dashboardHref || pathname.startsWith(`${dashboardHref}/`)),
          )

          if (!multi) {
            const item = group.items[0]
            return (
              <div key={group.title} className="space-y-1">
                <NavLink
                  item={item}
                  pathname={pathname}
                  collapsed={false}
                  groupTitle={group.title}
                  label={itemLabel(item.title)}
                />
              </div>
            )
          }

          return (
            <div key={group.title} className="space-y-0.5">
              <div className={cn(
                "group flex w-full items-center rounded-xl text-xs font-semibold uppercase tracking-wider transition-colors",
                dashboardActive ? "bg-primary/8 text-primary" : "text-muted-foreground/80 hover:bg-accent/60 hover:text-foreground",
              )}>
                {dashboardHref ? <Link
                  href={dashboardHref}
                  aria-current={pathname === dashboardHref ? "page" : undefined}
                  onClick={() => { if (!open) toggleGroup(group.title) }}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-xl px-3 py-2 focus-visible:outline-primary"
                >
                  {GroupIcon && <NavGradientIcon icon={GroupIcon} tone={resolveNavTone(group.title)} size="sm" className="shadow-none" />}
                  <span className="truncate">{groupLabel(group.title)}</span>
                </Link> : <button type="button" onClick={() => { if (!isSearching) toggleGroup(group.title) }} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-start">
                  {GroupIcon && <NavGradientIcon icon={GroupIcon} tone={resolveNavTone(group.title)} size="sm" className="shadow-none" />}
                  <span className="truncate">{groupLabel(group.title)}</span>
                </button>}
                {!isSearching && <button
                  type="button"
                  onClick={() => toggleGroup(group.title)}
                  aria-label={`${open ? "Collapse" : "Expand"} ${groupLabel(group.title)}`}
                  aria-expanded={open}
                  aria-controls={`nav-group-${group.title.replace(/\s+/g, "-").toLowerCase()}`}
                  className="rounded-lg p-3 hover:bg-primary/10 focus-visible:outline-primary"
                ><ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", !open && "-rotate-90 rtl:rotate-90")} /></button>}
              </div>

              <AnimatePresence initial={false}>
                {open && (
                  <motion.div
                    id={`nav-group-${group.title.replace(/\s+/g, "-").toLowerCase()}`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18, ease: "easeInOut" }}
                    className="overflow-hidden"
                  >
                    <div className="space-y-0.5 pb-1">
                      {group.items.map((item) => (
                        <NavLink
                          key={item.href}
                          item={item}
                          pathname={pathname}
                          collapsed={false}
                          nested
                          groupTitle={group.title}
                          label={itemLabel(item.title)}
                          siblingHrefs={group.items.map((entry) => entry.href)}
                        />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )
        })}
      </nav>
    </div>
  )
}
