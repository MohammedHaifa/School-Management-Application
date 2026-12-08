"use client"

import { motion } from "framer-motion"
import { ArrowLeft, Users, GraduationCap, CalendarCheck, CreditCard } from "lucide-react"
import Link from "next/link"
import { cn } from "@/lib/utils"
import type { StudentDashboardData } from "@/lib/api/student-dashboard"
import { canStaffPrintIdCards } from "@/lib/print/id-card-batch.js"
import { usePermissionStore } from "@/stores/permission-store"

const statusStyles: Record<string, string> = {
  present: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  absent: "bg-red-500/15 text-red-700 dark:text-red-400",
  late: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  half_day: "bg-orange-500/15 text-orange-700 dark:text-orange-400",
  excused: "bg-sky-500/15 text-sky-700 dark:text-sky-400",
  leave: "bg-violet-500/15 text-violet-700 dark:text-violet-400",
}

function formatStatus(status: string | null) {
  if (!status) return "Not marked"
  return status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
}

interface StudentHeroProps {
  data: StudentDashboardData
  from: "parent" | "staff"
  backHref: string
  showSwitchChild?: boolean
}

export function StudentHero({ data, from, backHref, showSwitchChild }: StudentHeroProps) {
  const { student, enrollment, today } = data
  const permissions = usePermissionStore((s) => s.permissions)
  const canPrintCard = from === "staff" && canStaffPrintIdCards(permissions)
  const initials = `${student.firstName?.[0] ?? ""}${student.lastName?.[0] ?? ""}`.toUpperCase()
  const att = today.attendanceStatus

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className={cn(
        "relative overflow-hidden rounded-2xl sm:rounded-3xl border border-primary/10 p-5 sm:p-6 lg:p-8 shadow-sm",
        // Soft, light wash — avoids the heavy solid primary gradient
        "bg-gradient-to-br from-indigo-50/90 via-sky-50/70 to-violet-50/80",
        "dark:from-indigo-950/35 dark:via-slate-900/40 dark:to-violet-950/25",
      )}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-400/70 via-sky-400/60 to-violet-400/70" />
      <div className="pointer-events-none absolute -top-24 -right-16 h-52 w-52 rounded-full bg-indigo-300/20 blur-3xl dark:bg-indigo-500/10" />
      <div className="pointer-events-none absolute -bottom-20 left-1/4 h-40 w-40 rounded-full bg-sky-300/15 blur-2xl dark:bg-sky-500/10" />

      <div className="relative z-10 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={backHref}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border/60 bg-background/70 px-3 text-sm font-medium text-foreground backdrop-blur-sm transition-colors hover:bg-background"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">
              {from === "parent" ? (showSwitchChild ? "Children" : "Back") : "Students"}
            </span>
          </Link>
          <div className="flex items-center gap-2">
            {canPrintCard ? (
              <Link
                href={`/settings/id-cards/print?enrollmentId=${encodeURIComponent(enrollment.id)}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border/60 bg-background/70 px-3 text-sm font-medium text-foreground backdrop-blur-sm transition-colors hover:bg-background"
              >
                <CreditCard className="h-4 w-4" />
                ID card
              </Link>
            ) : null}
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-primary/8 px-3 py-1.5 text-xs font-medium text-primary dark:bg-primary/15 dark:text-indigo-200">
              {from === "parent" ? <Users className="h-3.5 w-3.5" /> : <GraduationCap className="h-3.5 w-3.5" />}
              <span>{from === "parent" ? "Parent view" : "Staff view"}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-100 to-sky-100 shadow-sm sm:h-20 sm:w-20 dark:border-indigo-800/50 dark:from-indigo-900/60 dark:to-sky-900/40">
            <span className="text-xl font-bold text-indigo-700 sm:text-2xl dark:text-indigo-200">
              {initials || "?"}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl lg:text-3xl">
              {student.fullName}
            </h1>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">
              {[enrollment.gradeName, enrollment.sectionName && `Sec ${enrollment.sectionName}`, enrollment.rollNumber && `Roll ${enrollment.rollNumber}`]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground/80">
              {[enrollment.academicYearLabel, student.admissionNumber && `#${student.admissionNumber}`]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/80 px-3 py-1 text-xs font-semibold text-foreground",
              att && statusStyles[att],
            )}
          >
            <CalendarCheck className="h-3.5 w-3.5" />
            Today: {formatStatus(att)}
          </span>
        </div>
      </div>
    </motion.div>
  )
}
