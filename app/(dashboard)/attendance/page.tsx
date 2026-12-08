"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import { ArrowRight, BarChart3, ClipboardCheck, Settings2, UsersRound } from "lucide-react"

import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { InsightBars, InsightDonut, InsightPanel, InsightProgress, Metric } from "@/components/dashboard/insight-charts"

const attendanceModules = [
  {
    title: "Attendance Types",
    description: "Create and manage shift, period, and exam attendance types.",
    href: "/attendance/types",
    icon: Settings2,
    label: "Configure types",
    accent: "from-violet-500/15 via-purple-500/5 to-transparent",
    iconStyle: "bg-violet-500/10 text-violet-600 dark:text-violet-300",
    borderStyle: "group-hover:border-violet-400/60",
  },
  {
    title: "Take Attendance",
    description: "Mark student attendance quickly with a mobile-friendly roster.",
    href: "/attendance/take",
    icon: ClipboardCheck,
    label: "Start attendance",
    accent: "from-blue-500/15 via-cyan-500/5 to-transparent",
    iconStyle: "bg-blue-500/10 text-blue-600 dark:text-blue-300",
    borderStyle: "group-hover:border-blue-400/60",
  },
  {
    title: "Attendance Register",
    description: "Review monthly and weekly attendance records by class.",
    href: "/attendance/register",
    icon: BarChart3,
    label: "View register",
    accent: "from-emerald-500/15 via-teal-500/5 to-transparent",
    iconStyle: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
    borderStyle: "group-hover:border-emerald-400/60",
  },
]

export default function AttendancePage() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full min-w-0"
    >
      <Breadcrumbs items={[{ label: "Attendance" }]} />
      <PageHeader
        title="Attendance"
        description="Configure attendance, mark students, and review records."
      />

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {attendanceModules.map((module, index) => {
          const Icon = module.icon

          return (
            <motion.div
              key={module.href}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.06 }}
              className="h-full"
            >
              <Link
                href={module.href}
                className={`group relative flex h-full min-h-[148px] flex-col overflow-hidden rounded-2xl border border-border/60 bg-card p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${module.borderStyle}`}
              >
                <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${module.accent}`} />
                <div className="relative flex h-full flex-col">
                  <div className="flex items-start gap-3">
                    <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${module.iconStyle}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>

                  <div className="mt-3">
                    <h2 className="text-base font-semibold tracking-tight">{module.title}</h2>
                    <p className="mt-1.5 text-sm leading-5 text-muted-foreground">{module.description}</p>
                  </div>

                  <div className="mt-auto flex items-center justify-between pt-3 text-sm font-semibold text-primary">
                    <span>{module.label}</span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 transition-transform group-hover:translate-x-1">
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              </Link>
            </motion.div>
          )
        })}
      </div>

      <section className="mt-6 space-y-4">
        <div className="grid gap-3 sm:grid-cols-3"><Metric label="Students today" value="1,248" detail="Across all active classes" /><Metric label="Present" value="1,174" detail="94.1% marked present" /><Metric label="Needs follow-up" value="74" detail="Absent or late today" /></div>
        <div className="grid gap-4 xl:grid-cols-2">
          <InsightPanel title="Today’s attendance" description="Live class attendance snapshot" icon={UsersRound}><InsightDonut data={[{ name: "Present", value: 1174 }, { name: "Late", value: 26 }, { name: "Absent", value: 48 }]} label="Students" recordLabel="students" /></InsightPanel>
          <InsightPanel title="Class completion" description="Roster marking progress for today" icon={ClipboardCheck}><InsightProgress data={[{ name: "Class 5", value: 100 }, { name: "Class 6", value: 92 }, { name: "Class 7", value: 100 }, { name: "Class 8", value: 84 }, { name: "Class 9", value: 76 }]} unit="%" maximum={100} /></InsightPanel>
        </div>
        <InsightPanel title="Attendance trend" description="Present students over the current school week" icon={BarChart3}><InsightBars data={[{ name: "Mon", value: 1198 }, { name: "Tue", value: 1204 }, { name: "Wed", value: 1186 }, { name: "Thu", value: 1210 }, { name: "Fri", value: 1174 }]} unit=" students" /></InsightPanel>
      </section>
    </motion.div>
  )
}
