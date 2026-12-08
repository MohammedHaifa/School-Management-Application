"use client"

import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import {
  Menu,
  LogOut,
  User,
  Settings,
  ArrowLeftRight,
  GraduationCap,
  Users,
  Bell,
  Languages,
  Sun,
  Moon,
  Monitor,
  Check,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { ThemeToggle } from "@/components/shared/theme-toggle"
import { LanguageSwitcher } from "@/components/shared/language-switcher"
import { NotificationBell, resolveInboxHref } from "@/components/communication/notification-bell"
import { HeaderIdentity } from "@/components/layout/app-brand"
import { CampusSwitcher } from "@/components/layout/campus-switcher"
import { sessionDisplayEmail, sessionDisplayName } from "@/lib/auth/corporate-session.js"
import { useAuth } from "@/hooks/use-auth"
import { useCommunicationInbox } from "@/hooks/use-communication-inbox"
import { usePermission } from "@/hooks/use-permission"
import { useUIStore } from "@/stores/ui-store"
import { useSurfaceMode } from "@/hooks/use-surface-mode"
import { useIsCompanySession } from "@/hooks/use-is-company-session"
import { useLocaleStore } from "@/stores/locale-store"
import { LOCALES, type Locale } from "@/lib/i18n/config"
import { useTranslations } from "@/lib/i18n/use-translations"
import { cn } from "@/lib/utils"

const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  ar: "العربية",
}

export function Header() {
  const { user, logout } = useAuth()
  const { toggleMobileSidebar } = useUIStore()
  const { showToggle, mode, setMode } = useSurfaceMode()
  const isCompanySession = useIsCompanySession()
  const t = useTranslations("header")
  const tCommon = useTranslations("common")
  const tLanguage = useTranslations("language")
  const pathname = usePathname()
  const router = useRouter()
  const { theme, setTheme } = useTheme()
  const locale = useLocaleStore((s) => s.locale)
  const setLocale = useLocaleStore((s) => s.setLocale)
  const canParentPortal = usePermission("parent-portal:access")
  const canStaffInbox = usePermission("communication-notifications:read")
  const { items: unreadItems, refetch: refetchInbox } = useCommunicationInbox({
    isRead: false,
    limit: 5,
  })

  useEffect(() => {
    if (isCompanySession) return
    refetchInbox()
  }, [isCompanySession, refetchInbox])

  const displayName = sessionDisplayName(user) || t("userFallback")
  const displayEmail = sessionDisplayEmail(user)
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .map((name) => name[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "U"
  const staffLabel = t("staff")
  const parentLabel = t("parent")
  const modeLabel = mode === "staff" ? staffLabel : parentLabel
  const otherModeLabel = mode === "staff" ? parentLabel : staffLabel
  const unreadCount = isCompanySession ? 0 : unreadItems.length
  const inboxHref = resolveInboxHref(pathname, canParentPortal, canStaffInbox)
  const themeOptions = [
    { value: "light", label: t("themeLight"), icon: Sun },
    { value: "dark", label: t("themeDark"), icon: Moon },
    { value: "system", label: t("themeSystem"), icon: Monitor },
  ] as const

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border/70 bg-card/90 px-4 text-card-foreground shadow-[0_8px_30px_-24px_rgba(15,23,42,0.5)] backdrop-blur-xl supports-[backdrop-filter]:bg-card/80 sm:gap-4 sm:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="shrink-0 border border-border/70 bg-background/70 shadow-sm hover:border-primary/30 hover:bg-accent lg:hidden"
        onClick={toggleMobileSidebar}
      >
        <Menu className="h-5 w-5" />
      </Button>

      <HeaderIdentity />

      <div className="ms-auto flex items-center gap-2">
        <CampusSwitcher />
        <div className="hidden items-center gap-2 lg:flex">
          {showToggle && (
            <div
              className="flex items-center rounded-xl border border-border/70 bg-background/70 p-0.5 shadow-sm"
              role="group"
              aria-label={t("switchSurface")}
            >
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={cn(
                  "h-8 gap-1.5 rounded-lg px-2.5 text-xs font-medium",
                  mode === "staff"
                    ? "bg-primary/10 text-primary hover:bg-primary/15"
                    : "text-muted-foreground hover:text-foreground",
                )}
                onClick={() => setMode("staff")}
                aria-pressed={mode === "staff"}
              >
                <Users className="h-3.5 w-3.5" />
                <span>{staffLabel}</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={cn(
                  "h-8 gap-1.5 rounded-lg px-2.5 text-xs font-medium",
                  mode === "parent"
                    ? "bg-primary/10 text-primary hover:bg-primary/15"
                    : "text-muted-foreground hover:text-foreground",
                )}
                onClick={() => setMode("parent")}
                aria-pressed={mode === "parent"}
              >
                <GraduationCap className="h-3.5 w-3.5" />
                <span>{parentLabel}</span>
              </Button>
            </div>
          )}

          <LanguageSwitcher />
          <ThemeToggle />
          {!isCompanySession && <NotificationBell />}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="relative h-10 w-10 rounded-full border border-primary/20 bg-background/70 p-0 shadow-sm ring-offset-card hover:border-primary/40 hover:bg-accent focus-visible:ring-primary/25"
              aria-label={t("openUserMenu")}
            >
              <Avatar className="h-9 w-9">
                <AvatarFallback className="bg-gradient-to-br from-violet-500 via-indigo-500 to-blue-600 text-sm font-semibold text-white shadow-inner">
                  {initials}
                </AvatarFallback>
              </Avatar>
              {unreadCount > 0 && (
                <span className="absolute -end-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-card lg:hidden" />
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60 rounded-xl border-border/70 p-1.5 shadow-xl">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium leading-none">{displayName}</p>
                {displayEmail ? (
                  <p className="text-xs leading-none text-muted-foreground">{displayEmail}</p>
                ) : null}
                {user?.corporateName ? (
                  <p className="text-xs leading-none text-muted-foreground">{user.corporateName}</p>
                ) : null}
                {showToggle && (
                  <p className="pt-0.5 text-[11px] text-muted-foreground">
                    {t("viewingAs", { mode: modeLabel })}
                  </p>
                )}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />

            <div className="lg:hidden">
              {!isCompanySession && (
                <DropdownMenuItem onClick={() => router.push(inboxHref)}>
                  <Bell className="me-2 h-4 w-4" />
                  <span className="min-w-0 flex-1">{t("notifications")}</span>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </DropdownMenuItem>
              )}

              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Languages className="me-2 h-4 w-4" />
                  {tLanguage("label")}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-40 rounded-xl border-border/70 p-1.5">
                  {LOCALES.map((option) => (
                    <DropdownMenuItem
                      key={option}
                      onClick={() => setLocale(option)}
                      className={locale === option ? "bg-primary/10 text-primary" : undefined}
                    >
                      <span className="min-w-0 flex-1">{LOCALE_LABELS[option]}</span>
                      {locale === option && <Check className="h-4 w-4" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Sun className="me-2 h-4 w-4" />
                  {t("theme")}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-40 rounded-xl border-border/70 p-1.5">
                  {themeOptions.map((option) => {
                    const Icon = option.icon
                    const isActive = (theme || "system") === option.value
                    return (
                      <DropdownMenuItem
                        key={option.value}
                        onClick={() => setTheme(option.value)}
                        className={isActive ? "bg-primary/10 text-primary" : undefined}
                      >
                        <Icon className="me-2 h-4 w-4" />
                        <span className="min-w-0 flex-1">{option.label}</span>
                        {isActive && <Check className="h-4 w-4" />}
                      </DropdownMenuItem>
                    )
                  })}
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              <DropdownMenuSeparator />
            </div>

            {showToggle && (
              <>
                <DropdownMenuItem onClick={() => setMode(mode === "staff" ? "parent" : "staff")}>
                  <ArrowLeftRight className="me-2 h-4 w-4" />
                  {t("switchTo", { mode: otherModeLabel })}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem>
              <User className="me-2 h-4 w-4" />
              {tCommon("profile")}
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Settings className="me-2 h-4 w-4" />
              {tCommon("settings")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={logout} className="text-destructive focus:text-destructive">
              <LogOut className="me-2 h-4 w-4" />
              {tCommon("signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
