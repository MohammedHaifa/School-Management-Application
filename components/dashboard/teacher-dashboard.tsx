"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import type { LucideIcon } from "lucide-react"
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  ClipboardPenLine,
  GraduationCap,
  LayoutGrid,
  NotebookPen,
  Users,
  ArrowRight,
  Clock3,
  AlertCircle,
  Sparkles,
  Percent,
  UserCheck,
} from "lucide-react"
import { WeatherHero } from "@/components/dashboard/weather-hero"
import { EmptyState } from "@/components/shared/empty-state"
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
import { useTeacherHome } from "@/hooks/use-teacher-dashboard"
import { useCampusWeather } from "@/hooks/use-weather"
import type {
  TeacherHomePeriod,
  TeacherHomeSection,
} from "@/lib/api/teacher-dashboard"

const chipClass =
  "border-white/55 bg-white/65 font-normal shadow-none backdrop-blur-md dark:border-white/10 dark:bg-card/55"

export type TeacherDashboardProps = {
  displayName: string
  schoolName?: string | null
  roles: { id?: string; name: string }[]
}

export function TeacherDashboard({
  displayName,
  schoolName,
  roles,
}: TeacherDashboardProps) {
  const { data, isLoading, isError, error, refetch, isFetching } =
    useTeacherHome()
  const weatherQuery = useCampusWeather()
  const { tenantInfo } = useAuth()
  const liveWeather = weatherQuery.data?.available ? weatherQuery.data : null
  const locationLabel = formatLocationLabel(tenantInfo?.contactAddress)

  const canAttendance = usePermission("attendance:read")
  const canMarks = usePermission("marks:entry")
  const canDiary = usePermission("diary:read")
  const canTimetable = usePermission("timetable:read")

  const next = data?.today?.nextPeriod
  const sections = data?.sections ?? []
  const periods = data?.today?.periods ?? []

  const statusLine = (() => {
    if (isLoading) return "Loading your day…"
    if (!data?.teacher) {
      return "No staff teaching profile is linked to this login yet."
    }
    if (!data.hasTeachingAssignments) {
      return data.academicYear
        ? `No class assignments for ${data.academicYear.name} yet.`
        : "No active academic year — assignments will show when set up."
    }
    if (next) {
      return `Up next: ${next.periodName ?? "Period"} · ${next.subjectName ?? "Class"}${
        next.sectionName
          ? ` · ${next.gradeName ? `${next.gradeName} ` : ""}${next.sectionName}`
          : ""
      }${next.startLabel ? ` (${next.startLabel})` : ""}`
    }
    if (periods.length) {
      return "No more classes scheduled for today."
    }
    return `No timetable periods for ${data.today.dayOfWeek}.`
  })()

  return (
    <div className="space-y-6">
      <WeatherHero
        title={`${greetingForHour(new Date().getHours())}, ${displayName}`}
        description={
          schoolName
            ? `Teacher workspace at ${schoolName}`
            : "Your classroom today"
        }
        locationLabel={liveWeather?.locationLabel || locationLabel}
        weather={liveWeather}
        weatherLoading={weatherQuery.isLoading}
        chips={
          <>
            <Badge variant="secondary" className={cn("gap-1", chipClass)}>
              <GraduationCap className="h-3 w-3" />
              Teacher home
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
            {canAttendance && (
              <Button asChild size="sm" className="gradient-primary text-primary-foreground">
                <Link href="/attendance">
                  <ClipboardCheck className="mr-2 h-4 w-4" />
                  Take attendance
                </Link>
              </Button>
            )}
            {canMarks && (
              <Button
                asChild
                size="sm"
                variant="outline"
                className="rounded-full border-white/60 bg-white/75 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-card/70"
              >
                <Link href="/marks-entry">
                  <ClipboardPenLine className="mr-2 h-4 w-4" />
                  Marks
                </Link>
              </Button>
            )}
            {canDiary && (
              <Button
                asChild
                size="sm"
                variant="outline"
                className="rounded-full border-white/60 bg-white/75 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-card/70"
              >
                <Link href="/diary">
                  <NotebookPen className="mr-2 h-4 w-4" />
                  Diary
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

      {/* Hero status + faculty attendance */}
      <div className="grid gap-4 lg:grid-cols-[1fr_minmax(11rem,14rem)]">
        <Card className="glass-glossy rounded-2xl">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" />
              Today · {data?.today?.dayOfWeek ?? "—"}
            </CardTitle>
            <CardDescription className="text-sm text-foreground/80">
              {statusLine}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-4 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4" />
              {isLoading
                ? "…"
                : `${sections.length} section${sections.length === 1 ? "" : "s"}`}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="h-4 w-4" />
              {isLoading
                ? "…"
                : `${data?.today?.remainingCount ?? 0} period${
                    (data?.today?.remainingCount ?? 0) === 1 ? "" : "s"
                  } left`}
            </span>
            {data?.teacher?.employeeCode && (
              <span className="inline-flex items-center gap-1.5">
                Code {data.teacher.employeeCode}
              </span>
            )}
            {data?.myAttendance?.todayStatus && (
              <span className="inline-flex items-center gap-1.5 capitalize">
                <UserCheck className="h-4 w-4" />
                Today: {data.myAttendance.todayStatus.replace(/_/g, " ")}
              </span>
            )}
          </CardContent>
        </Card>

        <Card className="glass-glossy overflow-hidden rounded-2xl">
          <CardContent className="flex h-full flex-col justify-center gap-1 p-5">
            <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Percent className="h-3.5 w-3.5" />
              My attendance
            </div>
            {isLoading ? (
              <Skeleton className="mt-1 h-10 w-24" />
            ) : data?.myAttendance?.percentage != null ? (
              <>
                <p
                  className={cn(
                    "text-3xl font-semibold tabular-nums tracking-tight",
                    data.myAttendance.percentage >= 90
                      ? "text-emerald-600 dark:text-emerald-400"
                      : data.myAttendance.percentage >= 75
                        ? "text-foreground"
                        : "text-amber-600 dark:text-amber-400",
                  )}
                >
                  {data.myAttendance.percentage}
                  <span className="text-lg font-medium text-muted-foreground">
                    %
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {data.myAttendance.presentDays} present ·{" "}
                  {data.myAttendance.absentDays} absent
                  {data.myAttendance.leaveDays > 0
                    ? ` · ${data.myAttendance.leaveDays} leave`
                    : ""}
                </p>
                <p className="text-[11px] text-muted-foreground/80">
                  {data.myAttendance.periodLabel}
                </p>
              </>
            ) : (
              <>
                <p className="text-2xl font-semibold text-muted-foreground">—</p>
                <p className="text-xs text-muted-foreground">
                  No attendance records in the last{" "}
                  {data?.myAttendance?.periodDays ?? 30} days
                </p>
              </>
            )}
            <Button
              asChild
              variant="link"
              size="sm"
              className="mt-1 h-auto justify-start px-0 text-xs"
            >
              <Link href="/staff-attendance/me">My attendance</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {isError && (
        <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <div className="flex-1">
            <p className="font-medium text-foreground">Could not load teacher home</p>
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

      {/* My sections */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
            My sections
          </h2>
          {canTimetable && (
            <Button asChild variant="ghost" size="sm" className="h-8 text-xs">
              <Link href="/timetable">
                Full timetable
                <ArrowRight className="ml-1 h-3 w-3" />
              </Link>
            </Button>
          )}
        </div>

        {isLoading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-36 rounded-xl" />
            ))}
          </div>
        )}

        {!isLoading && sections.length === 0 && (
          <EmptyState
            icon={LayoutGrid}
            title="No teaching assignments"
            description={
              data?.teacher
                ? "When you are assigned to sections for the active year, they will appear here."
                : "Link this user to a staff/teacher profile and add assignments to unlock this home."
            }
          />
        )}

        {!isLoading && sections.length > 0 && (
          <motion.div
            initial="hidden"
            animate="show"
            variants={{
              hidden: { opacity: 0 },
              show: { opacity: 1, transition: { staggerChildren: 0.05 } },
            }}
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {sections.map((section) => (
              <motion.div
                key={section.sectionId}
                variants={{
                  hidden: { opacity: 0, y: 10 },
                  show: { opacity: 1, y: 0 },
                }}
              >
                <SectionCard section={section} canAttendance={canAttendance} />
              </motion.div>
            ))}
          </motion.div>
        )}
      </section>

      {/* Today's timetable */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Today&apos;s periods
        </h2>
        {isLoading && <Skeleton className="h-40 w-full rounded-xl" />}
        {!isLoading && periods.length === 0 && (
          <Card className="glass-glossy rounded-2xl border-dashed">
            <CardContent className="flex items-center gap-3 py-8 text-sm text-muted-foreground">
              <CalendarDays className="h-5 w-5 shrink-0" />
              No periods on the timetable for today.
            </CardContent>
          </Card>
        )}
        {!isLoading && periods.length > 0 && (
          <div className="space-y-2">
            {periods.map((p) => (
              <PeriodRow
                key={p.entryId}
                period={p}
                isNext={next?.entryId === p.entryId}
              />
            ))}
          </div>
        )}
      </section>

      {/* Quick links */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Quick links
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {canAttendance && (
            <QuickLink
              href="/attendance"
              title="Attendance"
              description="Mark class attendance"
              icon={ClipboardCheck}
            />
          )}
          {canMarks && (
            <QuickLink
              href="/marks-entry"
              title="Marks entry"
              description="Enter exam marks"
              icon={ClipboardPenLine}
            />
          )}
          {canDiary && (
            <QuickLink
              href="/diary"
              title="Diary"
              description="Class diary entries"
              icon={NotebookPen}
            />
          )}
          {canTimetable && (
            <QuickLink
              href="/timetable"
              title="Timetable"
              description="Full schedule"
              icon={CalendarDays}
            />
          )}
          <QuickLink
            href="/dashboard?view=modules"
            title="All modules"
            description="Permission-based launcher"
            icon={LayoutGrid}
          />
        </div>
      </section>
    </div>
  )
}

function SectionCard({
  section,
  canAttendance,
}: {
  section: TeacherHomeSection
  canAttendance: boolean
}) {
  const subjectNames = section.subjects
    .map((s) => s.subjectName)
    .filter(Boolean)
    .slice(0, 4)
  const more = section.subjects.length - subjectNames.length

  return (
    <Card className="glass-glossy h-full rounded-2xl transition-all hover:shadow-md">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base">
              {section.gradeName ? `${section.gradeName} · ` : ""}
              {section.sectionName}
            </CardTitle>
            <CardDescription className="mt-1 flex flex-wrap gap-1.5">
              {section.isClassTeacher && (
                <Badge variant="secondary" className="text-[10px] font-normal">
                  Class teacher
                </Badge>
              )}
              <span className="text-xs text-muted-foreground">
                {section.studentCount} student
                {section.studentCount === 1 ? "" : "s"}
              </span>
            </CardDescription>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BookOpen className="h-4 w-4" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="line-clamp-2 text-xs text-muted-foreground">
          {subjectNames.join(" · ")}
          {more > 0 ? ` +${more} more` : ""}
        </p>
        {canAttendance && (
          <Button asChild size="sm" variant="outline" className="w-full">
            <Link href={`/attendance?sectionId=${section.sectionId}`}>
              <ClipboardCheck className="mr-2 h-3.5 w-3.5" />
              Attendance
            </Link>
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

function PeriodRow({
  period,
  isNext,
}: {
  period: TeacherHomePeriod
  isNext?: boolean
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm",
        isNext
          ? "border-primary/40 bg-primary/5"
          : "glass-glossy border-white/40",
      )}
    >
      <div className="min-w-[5.5rem] font-medium tabular-nums text-foreground">
        {period.startLabel && period.endLabel
          ? `${period.startLabel}–${period.endLabel}`
          : period.periodName || "Period"}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium truncate">
          {period.subjectName || "Class"}
          {isNext && (
            <Badge variant="secondary" className="ml-2 text-[10px] font-normal">
              Next
            </Badge>
          )}
        </p>
        <p className="text-xs text-muted-foreground truncate">
          {[period.gradeName, period.sectionName].filter(Boolean).join(" · ")}
          {period.room ? ` · ${period.room}` : ""}
        </p>
      </div>
      {period.periodName && (
        <span className="text-xs text-muted-foreground">{period.periodName}</span>
      )}
    </div>
  )
}

function QuickLink({
  href,
  title,
  description,
  icon: Icon,
}: {
  href: string
  title: string
  description: string
  icon: LucideIcon
}) {
  return (
    <Link href={href} className="group block">
      <Card className="glass-glossy h-full rounded-2xl transition-all hover:shadow-md">
        <CardHeader className="flex flex-row items-start gap-3 space-y-0 p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-1 text-sm">
              {title}
              <ArrowRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
            </CardTitle>
            <CardDescription className="text-xs">{description}</CardDescription>
          </div>
        </CardHeader>
      </Card>
    </Link>
  )
}
