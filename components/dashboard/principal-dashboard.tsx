"use client"

import type { PrincipalHomeResponse } from "@/lib/api/principal-dashboard"
import { PulseCard } from "./pulse-card"
import Link from "next/link"
import { InsightPanel, InsightBars, InsightDonut } from "./insight-charts"
import { SectionAttendanceOverview } from "./section-attendance-overview"
import { motion } from "framer-motion"
import type { LucideIcon } from "lucide-react"
import {
  GraduationCap,
  IndianRupee,
  CalendarCheck2,
  ChartPie,
  Users,
  CalendarOff,
  BadgeIndianRupee,
  ClipboardCheck,
  UserCheck,
  ArrowRight,
  AlertTriangle,
  Sparkles,
  LayoutGrid,
  BookOpen,
  AlertCircle,
  CalendarDays,
  FileText,
} from "lucide-react"
import { WeatherHero } from "@/components/dashboard/weather-hero"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { formatLocationLabel, greetingForHour } from "@/lib/dashboard/weather"
import { useAuth } from "@/hooks/use-auth"
import { usePermission } from "@/hooks/use-permission"
import { usePrincipalHome } from "@/hooks/use-principal-dashboard"
import { useCampusWeather } from "@/hooks/use-weather"

const QUICK_LINK_ICONS: Record<string, LucideIcon> = {
  "/students": GraduationCap,
  "/teachers": Users,
  "/attendance": CalendarDays,
  "/staff-attendance": UserCheck,
  "/leave": CalendarOff,
  "/fee-payments": BadgeIndianRupee,
  "/exams": FileText,
  "/timetable": CalendarDays,
}

function formatInr(amount: number): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount || 0)
  } catch {
    return `₹${Math.round(amount || 0).toLocaleString()}`
  }
}

export type PrincipalDashboardProps = {
  displayName: string
  schoolName?: string | null
  roles: { id?: string; name: string }[]
}

export function PrincipalDashboard({
  displayName,
  schoolName,
  roles,
}: PrincipalDashboardProps) {
  const { data: homeData, isLoading, isError, error, refetch, isFetching } =
    usePrincipalHome()
  const data: PrincipalHomeResponse | undefined = homeData
  const weatherQuery = useCampusWeather()
  const { tenantInfo } = useAuth()
  const liveWeather = weatherQuery.data?.available ? weatherQuery.data : null

  const hasStudents = usePermission("students:read")
  const hasStaff = usePermission("teachers:read")
  const hasLeave = usePermission("leave:read")
  const hasFees = usePermission("fee-payments:read")
  const hasAttendance = usePermission("attendance:read")
  const hasSections = usePermission("sections:read")

  const k = data?.kpis
  const schoolLabel =
    data?.school?.schoolName || schoolName || "your school"
  const locationLabel = formatLocationLabel(tenantInfo?.contactAddress)
  const chipClass =
    "border-white/55 bg-white/65 font-normal shadow-none backdrop-blur-md dark:border-white/10 dark:bg-card/55"

  return (
    <div className="space-y-6">
      <WeatherHero
        title={`${greetingForHour(new Date().getHours())}, ${displayName}`}
        description={
          data?.academicYear
            ? `School command center · ${schoolLabel} · ${data.academicYear.name}`
            : `School command center · ${schoolLabel}`
        }
        locationLabel={liveWeather?.locationLabel || locationLabel}
        weather={liveWeather}
        weatherLoading={weatherQuery.isLoading}
        chips={
          <>
            <Badge variant="secondary" className={cn("gap-1", chipClass)}>
              <Sparkles className="h-3 w-3" />
              School head home
            </Badge>
            {data?.academicYear && (
              <Badge variant="outline" className={chipClass}>
                {data.academicYear.name}
              </Badge>
            )}
            {roles.map((r) => (
              <Badge key={r.id ?? r.name} variant="outline" className={chipClass}>
                {r.name}
              </Badge>
            ))}
          </>
        }
        actions={
          <>
            {hasLeave && (k?.leavePending ?? 0) > 0 && (
              <Button
                asChild
                size="sm"
                className="gradient-primary text-primary-foreground"
              >
                <Link href="/leave">
                  <CalendarOff className="mr-2 h-4 w-4" />
                  Review leave ({k?.leavePending})
                </Link>
              </Button>
            )}
            <Button
              asChild
              size="sm"
              variant="outline"
              className="rounded-full border-white/60 bg-white/75 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-card/70"
            >
              <Link href="/dashboard?view=modules">
                <LayoutGrid className="mr-2 h-4 w-4" />
                All modules
              </Link>
            </Button>
          </>
        }
      />

      {isError && (
        <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <div className="flex-1">
            <p className="font-medium">Could not load school pulse</p>
            <p className="text-muted-foreground">
              {(error as Error)?.message || "Please try again."}
            </p>
            <Button
              size="sm"
              variant="outline"
              className="mt-2"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              Retry
            </Button>
          </div>
        </div>
      )}

      {/* KPI cards — 3 per row (2 rows for the 6 KPIs), never 6 cramped in one line */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      ) : !isError && (
        <motion.div
          initial="hidden"
          animate="show"
          variants={{
            hidden: { opacity: 0 },
            show: { opacity: 1, transition: { staggerChildren: 0.05 } },
          }}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {[
            {
              title: "Students",
              comparison: data?.comparisons?.students,
              tone: "blue" as const,
              value: (k?.studentsActive ?? 0).toLocaleString("en-IN"),
              description: "Active enrollments",
              icon: GraduationCap,
              theme: "primary" as const,
              show: true,
            },
            {
              title: "Staff",
              comparison: data?.comparisons?.staff,
              tone: "emerald" as const,
              value: (k?.staffActive ?? 0).toLocaleString("en-IN"),
              description: "Active staff profiles",
              icon: Users,
              theme: "emerald" as const,
              show: true,
            },
            {
              title: "Student attendance",
              comparison: data?.comparisons?.studentAttendance,
              tone: "cyan" as const,
              value:
                k?.studentAttendanceToday?.percentage != null
                  ? `${k.studentAttendanceToday.percentage}%`
                  : "—",
              description:
                k?.studentAttendanceToday?.sessions
                  ? `${k.studentAttendanceToday.present} present · ${k.studentAttendanceToday.absent} absent`
                  : "No sessions marked today",
              icon: CalendarCheck2,
              theme: "sky" as const,
              show: true,
            },
            {
              title: "Staff present",
              comparison: data?.comparisons?.staffAttendance,
              tone: "violet" as const,
              value:
                k?.staffAttendanceToday?.percentage != null
                  ? `${k.staffAttendanceToday.percentage}%`
                  : "—",
              description: `${k?.staffAttendanceToday?.present ?? 0} present today`,
              icon: UserCheck,
              theme: "violet" as const,
              show: true,
            },
            {
              title: "Fees this month",
              comparison: data?.comparisons?.fees,
              tone: "amber" as const,
              value: formatInr(k?.feesMonth?.amountCollected ?? 0),
              description: `${k?.feesMonth?.paymentCount ?? 0} payments`,
              icon: IndianRupee,
              theme: "amber" as const,
              show: hasFees || (k?.feesMonth?.paymentCount ?? 0) > 0,
            },
            {
              title: "Leave pending",
              comparison: data?.comparisons?.leave,
              tone: "amber" as const,
              value: String(k?.leavePending ?? 0),
              description: "Awaiting approval",
              icon: CalendarOff,
              theme: "amber" as const,
              show: true,
            },
          ]
            .filter((c) => c.show)
            .map((card) => (
              <motion.div
                key={card.title}
                className="h-full"
                variants={{
                  hidden: { opacity: 0, y: 10 },
                  show: { opacity: 1, y: 0 },
                }}
              >
                <PulseCard
                  title={card.title}
                  value={card.value}
                  description={card.description}
                  icon={card.icon}
                  tone={card.tone}
                  comparison={card.comparison}
                />
              </motion.div>
            ))}
        </motion.div>
      )}

      {!isLoading && !isError && k && <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        {hasFees && <InsightPanel title="Monthly fee collection" description="Amount in lakh (₹) · current month to date">
          {data?.feeHistory ? <InsightBars data={data.feeHistory.map(d => ({ ...d, value: Math.round(d.value / 100000 * 100) / 100 }))} unit=" lakh" /> : <p className="text-sm text-muted-foreground">Collection history is unavailable.</p>}
        </InsightPanel>}
        <InsightPanel icon={ChartPie} title="Student attendance" description="Today’s recorded attendance marks across sessions">
          <InsightDonut recordLabel="marks" label="Attendance marks" data={[{ name: "Present / late / half day", value: k.studentAttendanceToday.present }, { name: "Other", value: k.studentAttendanceToday.other }, { name: "Absent", value: k.studentAttendanceToday.absent }]} />
        </InsightPanel>
      </div>}

      {/* Section attendance — per-section toggles, charts and live table */}
      {!isLoading && !isError && hasAttendance && hasSections && (
        <SectionAttendanceOverview academicYearId={data?.academicYear?.id ?? null} />
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Needs attention */}
        <Card className="glass-glossy rounded-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              Needs attention
            </CardTitle>
            <CardDescription>Actionable items across the school</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {isLoading && (
              <>
                <Skeleton className="h-14 w-full rounded-lg" />
                <Skeleton className="h-14 w-full rounded-lg" />
              </>
            )}
            {!isLoading && !(data?.alerts?.length) && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Nothing urgent right now. Pulse looks calm.
              </p>
            )}
            {!isLoading &&
              data?.alerts?.map((a) => (
                <Link
                  key={a.id}
                  href={a.href}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm transition-colors hover:bg-muted/40",
                    a.severity === "high" &&
                      "border-destructive/30 bg-destructive/5",
                    a.severity === "medium" &&
                      "border-amber-500/25 bg-amber-500/5",
                    a.severity === "low" && "border-border/60",
                  )}
                >
                  <span className="font-medium text-foreground">{a.title}</span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs text-primary">
                    {a.action}
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </Link>
              ))}
          </CardContent>
        </Card>

        {/* Quick links */}
        <Card className="glass-glossy rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">Quick links</CardTitle>
            <CardDescription>Jump into school operations</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {(data?.quickLinks ?? []).map((link) => (
              <QuickLink
                key={link.href}
                href={link.href}
                title={link.title}
                icon={QUICK_LINK_ICONS[link.href]}
              />
            ))}
            {!isLoading && !(data?.quickLinks?.length) && (
              <>
                {hasStudents && (
                  <QuickLink
                    href="/students"
                    title="Students"
                    icon={GraduationCap}
                  />
                )}
                {hasStaff && (
                  <QuickLink href="/teachers" title="Staff" icon={Users} />
                )}
                {hasAttendance && (
                  <QuickLink
                    href="/attendance"
                    title="Attendance"
                    icon={CalendarDays}
                  />
                )}
                {hasLeave && (
                  <QuickLink href="/leave" title="Leave" icon={CalendarOff} />
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* My classes strip for teaching principals */}
      {data?.myClasses?.hasAssignments && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
              My classes
            </h2>
            <Button asChild variant="ghost" size="sm" className="h-8 text-xs">
              <Link href="/attendance">
                Teaching tools
                <ArrowRight className="ml-1 h-3 w-3" />
              </Link>
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.myClasses.sections.map((s) => (
              <Card
                key={s.sectionId}
                className="border-border/60 transition-colors hover:border-primary/25"
              >
                <CardHeader className="flex flex-row items-start gap-3 space-y-0 p-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <CardTitle className="text-sm">
                      {s.gradeName ? `${s.gradeName} · ` : ""}
                      {s.sectionName}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {s.studentCount} students · {s.subjectCount} subject
                      {s.subjectCount === 1 ? "" : "s"}
                      {s.isClassTeacher ? " · Class teacher" : ""}
                    </CardDescription>
                  </div>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function QuickLink({
  href,
  title,
  icon: Icon,
}: {
  href: string
  title: string
  icon?: LucideIcon
}) {
  return (
    <Link
      href={href}
      className="group flex items-center justify-between rounded-xl border border-border/40 bg-white/45 px-3 py-2.5 text-sm transition-colors hover:border-primary/30 hover:bg-white/70 dark:bg-background/30"
    >
      <span className="inline-flex items-center gap-2 font-medium">
        {Icon && <Icon className="h-4 w-4 text-primary" />}
        {title}
      </span>
      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
    </Link>
  )
}
