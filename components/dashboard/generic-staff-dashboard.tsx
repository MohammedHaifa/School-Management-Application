"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import type { LucideIcon } from "lucide-react"
import {
  GraduationCap,
  UsersRound,
  UserRoundCog,
  ClipboardCheck,
  CalendarOff,
  CalendarDays,
  FileText,
  ClipboardPenLine,
  ChartNoAxesCombined,
  BadgeIndianRupee,
  CreditCard,
  Undo2,
  BookOpenCheck,
  Store,
  Bus,
  Building,
  ContactRound,
  CalendarHeart,
  Blocks,
  Bell,
  Megaphone,
  UserCog,
  Contact,
  FileUp,
  Settings2,
  Bot,
  CalendarRange,
  BookOpen,
  WalletCards,
  LayoutGrid,
  ArrowRight,
  Sparkles,
  Clock3,
  LibraryBig,
} from "lucide-react"
import { WeatherHero } from "@/components/dashboard/weather-hero"
import { EmptyState } from "@/components/shared/empty-state"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { formatLocationLabel, resolveTimeOfDay } from "@/lib/dashboard/weather"
import {
  getVisibleModuleCards,
  type ModuleCardCategory,
  type ModuleCardDef,
  type ModuleCardIconKey,
} from "@/lib/dashboard/module-cards"
import { type StaffDashboardType } from "@/lib/dashboard/resolve-staff-dashboard"
import { useAuth } from "@/hooks/use-auth"
import { useCampusWeather } from "@/hooks/use-weather"
import { usePermissionStore } from "@/stores/permission-store"
import { useTranslations } from "@/lib/i18n/use-translations"

const ICON_MAP: Record<ModuleCardIconKey, LucideIcon> = {
  students: GraduationCap,
  parents: UsersRound,
  staff: UserRoundCog,
  attendance: ClipboardCheck,
  staffAttendance: ClipboardCheck,
  myAttendance: Clock3,
  leave: CalendarOff,
  timetable: CalendarDays,
  exams: FileText,
  marks: ClipboardPenLine,
  results: ChartNoAxesCombined,
  fees: BadgeIndianRupee,
  payments: CreditCard,
  refunds: Undo2,
  accounts: BookOpenCheck,
  store: Store,
  transport: Bus,
  hostel: Building,
  library: LibraryBig,
  visitors: ContactRound,
  holidays: CalendarHeart,
  infrastructure: Blocks,
  notifications: Bell,
  publications: Megaphone,
  users: UserCog,
  roles: Contact,
  imports: FileUp,
  settings: Settings2,
  syllabus: BookOpenCheck,
  diary: BookOpen,
  payroll: WalletCards,
  ai: Bot,
  academicYears: CalendarRange,
  courses: BookOpen,
}

const CATEGORY_ORDER: ModuleCardCategory[] = [
  "finance",
  "people",
  "academic",
  "operations",
  "communication",
  "system",
]

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.04 },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0 },
}

const chipClass =
  "border-white/55 bg-white/65 font-normal shadow-none backdrop-blur-md dark:border-white/10 dark:bg-card/55"

export type GenericStaffDashboardProps = {
  displayName: string
  schoolName?: string | null
  roles: { id?: string; name: string }[]
  /** Resolved type (may be principal/teacher while UI still uses generic) */
  resolvedType: StaffDashboardType
  /** When true, show “coming soon” for principal/teacher dedicated homes */
  dedicatedHomePending?: boolean
}

export function GenericStaffDashboard({
  displayName,
  schoolName,
  roles,
  resolvedType,
  dedicatedHomePending = true,
}: GenericStaffDashboardProps) {
  const isLoaded = usePermissionStore((s) => s.isLoaded)
  const isLoading = usePermissionStore((s) => s.isLoading)
  const hasPermission = usePermissionStore((s) => s.hasPermission)
  const hasExactPermission = usePermissionStore((s) => s.hasExactPermission)
  const isHrefEntitled = usePermissionStore((s) => s.isHrefEntitled)
  const permissions = usePermissionStore((s) => s.permissions)
  const weatherQuery = useCampusWeather()
  const { tenantInfo } = useAuth()
  const liveWeather = weatherQuery.data?.available ? weatherQuery.data : null
  const locationLabel = formatLocationLabel(tenantInfo?.contactAddress)
  const t = useTranslations("dashboard")
  const timeOfDay = resolveTimeOfDay(new Date().getHours())
  const greetingKey = timeOfDay === "night" ? "evening" : timeOfDay

  const cards = isLoaded
    ? getVisibleModuleCards(hasPermission, {
        allPermissionCodes: permissions,
        isHrefEntitled,
        hasExactPermission,
      })
    : []

  const byCategory = CATEGORY_ORDER.map((cat) => ({
    category: cat,
    label: t(`categories.${cat}`),
    cards: cards.filter((c) => c.category === cat),
  })).filter((g) => g.cards.length > 0)

  const showPendingBanner =
    dedicatedHomePending &&
    (resolvedType === "principal" || resolvedType === "teacher")

  return (
    <div className="space-y-6">
      <WeatherHero
        title={`${t(`greeting.${greetingKey}`)}, ${displayName}`}
        description={
          schoolName
            ? t("workspaceAt", { school: schoolName })
            : t("workspace")
        }
        locationLabel={liveWeather?.locationLabel || locationLabel}
        weather={liveWeather}
        weatherLoading={weatherQuery.isLoading}
        chips={
          <>
            <Badge variant="secondary" className={cn("gap-1", chipClass)}>
              <LayoutGrid className="h-3 w-3" />
              {t("homeSuffix", { label: t(`types.${resolvedType}`) })}
            </Badge>
            {roles.map((r) => (
              <Badge key={r.id ?? r.name} variant="outline" className={chipClass}>
                {r.name}
              </Badge>
            ))}
            {!roles.length && isLoaded && (
              <span className="text-xs text-muted-foreground">{t("noRoles")}</span>
            )}
          </>
        }
      />

      {showPendingBanner && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-foreground"
        >
          <p className="flex items-start gap-2">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>
              <span className="font-medium">
                {resolvedType === "principal"
                  ? t("comingSoonPrincipal")
                  : t("comingSoonTeacher")}{" "}
              </span>
              {t("comingSoonBody")}
            </span>
          </p>
        </motion.div>
      )}

      {isLoading && !isLoaded && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      )}

      {isLoaded && cards.length === 0 && (
        <EmptyState
          icon={LayoutGrid}
          title={t("noModulesTitle")}
          description={t("noModulesDescription")}
        />
      )}

      {isLoaded &&
        byCategory.map((group) => (
          <section key={group.category} className="space-y-3">
            <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
              {group.label}
            </h2>
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="show"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {group.cards.map((card) => (
                <motion.div key={card.id} variants={itemVariants}>
                  <ModuleCard card={card} />
                </motion.div>
              ))}
            </motion.div>
          </section>
        ))}
    </div>
  )
}

function ModuleCard({ card }: { card: ModuleCardDef }) {
  const Icon = ICON_MAP[card.icon] ?? LayoutGrid
  const t = useTranslations("dashboard")

  return (
    <Link href={card.href} className="group block h-full">
      <Card
        className={cn(
          "glass-glossy h-full rounded-2xl transition-all duration-200",
          "hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-18px_rgba(15,23,42,0.22)]",
        )}
      >
        <CardHeader className="flex flex-row items-start gap-3 space-y-0 pb-2">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary/15">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <CardTitle className="flex items-center justify-between gap-2 text-base font-semibold">
              <span className="truncate">{t(`cards.${card.id}.title`)}</span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 rtl:rotate-180" />
            </CardTitle>
            <CardDescription className="line-clamp-2 text-xs leading-relaxed">
              {t(`cards.${card.id}.description`)}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <span className="text-[11px] text-muted-foreground/80">
            {t(`categories.${card.category}`)}
          </span>
        </CardContent>
      </Card>
    </Link>
  )
}
