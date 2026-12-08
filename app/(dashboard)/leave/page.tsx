"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import {
  ArrowRight,
  Calendar,
  Clock,
  FileText,
  Settings2,
  Users,
  CheckCircle2,
  XCircle,
  Inbox,
} from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import * as leaveApi from "@/lib/api/leave"

const modules = [
  {
    title: "Apply for Leave",
    description: "Submit a new staff leave request as a draft, then send it for approval.",
    icon: FileText,
    href: "/leave/apply",
    color: "from-blue-500 to-blue-600",
    lightColor: "bg-blue-50 dark:bg-blue-950/30",
    iconColor: "text-blue-600 dark:text-blue-400",
  },
  {
    title: "Leave Requests",
    description: "Review, approve, reject, cancel, or reapply leave for students and staff.",
    icon: Clock,
    href: "/leave/requests",
    color: "from-amber-500 to-amber-600",
    lightColor: "bg-amber-50 dark:bg-amber-950/30",
    iconColor: "text-amber-600 dark:text-amber-400",
  },
  {
    title: "Leave Categories",
    description: "Manage student and staff leave types, approval chains, and policy settings.",
    icon: Calendar,
    href: "/leave/categories",
    color: "from-violet-500 to-violet-600",
    lightColor: "bg-violet-50 dark:bg-violet-950/30",
    iconColor: "text-violet-600 dark:text-violet-400",
  },
  {
    title: "Leave Balances",
    description: "View allocated, used, pending, and available balances for staff leave types.",
    icon: Users,
    href: "/leave/balances",
    color: "from-emerald-500 to-emerald-600",
    lightColor: "bg-emerald-50 dark:bg-emerald-950/30",
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
  {
    title: "Calendar",
    description: "See who is on leave this month — approved and pending.",
    icon: Calendar,
    href: "/leave/calendar",
    color: "from-sky-500 to-sky-600",
    lightColor: "bg-sky-50 dark:bg-sky-950/30",
    iconColor: "text-sky-600 dark:text-sky-400",
  },
  {
    title: "Configuration",
    description: "Set working days, half-day rules, and low-balance alert thresholds.",
    icon: Settings2,
    href: "/leave/configuration",
    color: "from-cyan-500 to-cyan-600",
    lightColor: "bg-cyan-50 dark:bg-cyan-950/30",
    iconColor: "text-cyan-600 dark:text-cyan-400",
  },
]

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
}

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 100, damping: 15 },
  },
}

export default function LeavePage() {
  const [summary, setSummary] = useState<{
    totalRequests?: number
    pendingRequests?: number
    approvedRequests?: number
    rejectedRequests?: number
  } | null>(null)

  useEffect(() => {
    leaveApi.getLeaveSummary().then(setSummary).catch(() => {})
  }, [])

  const stats = [
    {
      label: "Total Requests",
      value: summary?.totalRequests ?? 0,
      icon: Inbox,
      accent: "border-l-slate-500",
      iconBg: "bg-slate-100 dark:bg-slate-900/40",
      iconColor: "text-slate-600 dark:text-slate-400",
    },
    {
      label: "Pending",
      value: summary?.pendingRequests ?? 0,
      icon: Clock,
      accent: "border-l-amber-500",
      iconBg: "bg-amber-100 dark:bg-amber-900/30",
      iconColor: "text-amber-600 dark:text-amber-400",
    },
    {
      label: "Approved",
      value: summary?.approvedRequests ?? 0,
      icon: CheckCircle2,
      accent: "border-l-emerald-500",
      iconBg: "bg-emerald-100 dark:bg-emerald-900/30",
      iconColor: "text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Rejected",
      value: summary?.rejectedRequests ?? 0,
      icon: XCircle,
      accent: "border-l-red-500",
      iconBg: "bg-red-100 dark:bg-red-900/30",
      iconColor: "text-red-600 dark:text-red-400",
    },
  ]

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: "Leave" }]} />
      <PageHeader
        title="Leave Management"
        description="Apply for leave, manage approvals, categories, balances, and school leave settings"
      >
        <Button asChild>
          <Link href="/leave/apply">
            <FileText className="mr-2 h-4 w-4" />
            Apply Leave
          </Link>
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <Card key={stat.label} className={`border-l-4 ${stat.accent}`}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${stat.iconBg}`}>
                  <Icon className={`h-4 w-4 ${stat.iconColor}`} />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid max-w-5xl grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        {modules.map((module) => {
          const Icon = module.icon
          return (
            <motion.div key={module.href} variants={cardVariants} className="h-full">
              <Link
                href={module.href}
                className="group block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <Card className="relative h-full gap-0 overflow-hidden border-border/70 bg-gradient-to-br from-card via-card to-muted/40 py-0 shadow-sm transition-all duration-300 ease-out group-hover:-translate-y-0.5 group-hover:shadow-[0_12px_28px_-18px_rgba(15,23,42,0.42)] motion-reduce:transform-none">
                  <div className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${module.color}`} />
                  <div
                    aria-hidden="true"
                    className={`absolute -right-12 -top-14 h-32 w-32 rounded-full opacity-30 blur-2xl transition-opacity duration-300 group-hover:opacity-60 ${module.lightColor}`}
                  />
                  <CardHeader className="relative flex flex-row items-center gap-3 px-4 pt-4 pb-2.5">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-current/10 ${module.lightColor}`}>
                      <Icon className={`h-[18px] w-[18px] ${module.iconColor}`} />
                    </div>
                    <CardTitle className="min-w-0 flex-1 text-base leading-5 tracking-tight">
                      {module.title}
                    </CardTitle>
                    <span
                      aria-hidden="true"
                      className={`flex h-7 w-7 shrink-0 translate-x-1 items-center justify-center rounded-full border border-current/10 bg-background/70 opacity-0 shadow-sm transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100 ${module.iconColor}`}
                    >
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
                    </span>
                  </CardHeader>
                  <CardContent className="relative px-4 pb-4">
                    <CardDescription className="line-clamp-2 text-[13px] leading-5">
                      {module.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              </Link>
            </motion.div>
          )
        })}
      </motion.div>
    </div>
  )
}
