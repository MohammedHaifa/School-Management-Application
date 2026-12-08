"use client"

import { useMemo } from "react"
import { motion } from "framer-motion"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import type { ChildAttendanceRecord } from "@/hooks/use-parent-portal"

interface AttendanceHeatmapProps {
  records: ChildAttendanceRecord[]
  month: number
  year: number
}

const statusColors: Record<string, string> = {
  present: "bg-emerald-500",
  absent: "bg-red-500",
  late: "bg-amber-400",
  half_day: "bg-orange-400",
  excused: "bg-sky-400",
  leave: "bg-violet-400",
}

const statusLabels: Record<string, string> = {
  present: "Present",
  absent: "Absent",
  late: "Late",
  half_day: "Half day",
  excused: "Excused",
  leave: "Leave",
}

/** Worst → best for day-level cell color when multiple sessions exist */
const STATUS_PRIORITY = ["absent", "leave", "half_day", "late", "excused", "present"]

function worstStatus(statuses: string[]): string | null {
  if (!statuses.length) return null
  for (const s of STATUS_PRIORITY) {
    if (statuses.includes(s)) return s
  }
  return statuses[0]
}

export function AttendanceHeatmap({ records, month, year }: AttendanceHeatmapProps) {
  const daysInMonth = new Date(year, month, 0).getDate()
  const firstDayOfWeek = new Date(year, month - 1, 1).getDay() // 0 = Sunday

  // Group all session marks by date (supports Morning + Afternoon same day)
  const byDate = useMemo(() => {
    const map = new Map<string, ChildAttendanceRecord[]>()
    for (const r of records) {
      const list = map.get(r.date) || []
      list.push(r)
      map.set(r.date, list)
    }
    return map
  }, [records])

  const days: {
    day: number | null
    date: string | null
    entries: ChildAttendanceRecord[]
    dayStatus: string | null
  }[] = []

  for (let i = 0; i < firstDayOfWeek; i++) {
    days.push({ day: null, date: null, entries: [], dayStatus: null })
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`
    const entries = byDate.get(dateStr) ?? []
    const dayStatus = worstStatus(entries.map((e) => e.status))
    days.push({ day: d, date: dateStr, entries, dayStatus })
  }

  const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
  const today = new Date()
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`

  const presentCount = records.filter((r) => r.status === "present").length
  const absentCount = records.filter((r) => r.status === "absent").length
  const lateCount = records.filter((r) => r.status === "late").length
  const uniqueDays = byDate.size

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-emerald-500" />
          <span className="text-xs text-muted-foreground">Present</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-red-500" />
          <span className="text-xs text-muted-foreground">Absent</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-amber-400" />
          <span className="text-xs text-muted-foreground">Late</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm border border-dashed border-muted-foreground/30 bg-transparent" />
          <span className="text-xs text-muted-foreground">No School / No Data</span>
        </div>
        <p className="text-[10px] text-muted-foreground w-full sm:w-auto">
          Days with multiple shifts use the most serious status for the cell color; tooltip lists every session.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-emerald-500/5 border border-emerald-500/10 p-3 text-center">
          <p className="text-lg font-bold text-emerald-600">{presentCount}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Present sessions</p>
        </div>
        <div className="rounded-xl bg-red-500/5 border border-red-500/10 p-3 text-center">
          <p className="text-lg font-bold text-red-600">{absentCount}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Absent sessions</p>
        </div>
        <div className="rounded-xl bg-amber-500/5 border border-amber-500/10 p-3 text-center">
          <p className="text-lg font-bold text-amber-600">{lateCount}</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Late sessions</p>
        </div>
      </div>
      {uniqueDays > 0 && (
        <p className="text-xs text-muted-foreground -mt-3">
          {records.length} session{records.length === 1 ? "" : "s"} across {uniqueDays} day
          {uniqueDays === 1 ? "" : "s"}
        </p>
      )}

      <div className="rounded-2xl border border-border/50 bg-card/50 backdrop-blur-sm p-4 sm:p-5">
        <div className="grid grid-cols-7 mb-2">
          {weekDays.map((wd) => (
            <div
              key={wd}
              className="text-center text-[10px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wider py-1"
            >
              {wd}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          <TooltipProvider delayDuration={200}>
            {days.map((d, index) => (
              <Tooltip key={index}>
                <TooltipTrigger asChild>
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.015, duration: 0.2 }}
                    className={cn(
                      "relative aspect-square rounded-lg flex flex-col items-center justify-center text-xs sm:text-sm font-medium transition-all duration-200",
                      d.day === null
                        ? "bg-transparent"
                        : d.dayStatus
                          ? `${statusColors[d.dayStatus] || "bg-muted"} text-white shadow-sm`
                          : "bg-muted/40 text-muted-foreground/50",
                      d.date === todayStr && d.dayStatus
                        ? "ring-2 ring-offset-1 ring-offset-background ring-primary"
                        : "",
                      d.date === todayStr && !d.dayStatus
                        ? "border border-dashed border-muted-foreground/30"
                        : "",
                      d.day !== null && !d.dayStatus && "hover:bg-muted/60",
                    )}
                  >
                    {d.day}
                    {/* Multi-session indicator dots */}
                    {d.entries.length > 1 && (
                      <span className="absolute bottom-0.5 left-1/2 flex -translate-x-1/2 gap-0.5">
                        {d.entries.slice(0, 4).map((e, i) => (
                          <span
                            key={e.id || i}
                            className={cn(
                              "h-1 w-1 rounded-full",
                              e.status === "present" && "bg-white/90",
                              e.status === "absent" && "bg-black/40",
                              e.status === "late" && "bg-white/70",
                              !["present", "absent", "late"].includes(e.status) && "bg-white/50",
                            )}
                          />
                        ))}
                      </span>
                    )}
                  </motion.div>
                </TooltipTrigger>
                {d.day !== null && d.date && (
                  <TooltipContent side="top" className="text-xs max-w-[220px]">
                    <p className="font-medium mb-1">{d.date}</p>
                    {d.entries.length === 0 ? (
                      <p className="text-muted-foreground">No record</p>
                    ) : (
                      <ul className="space-y-1">
                        {d.entries.map((e, i) => (
                          <li key={e.id || i} className="flex items-center justify-between gap-3">
                            <span className="text-muted-foreground truncate">
                              {e.sessionLabel || e.attendanceTypeName || e.shift || "Session"}
                            </span>
                            <span
                              className={cn(
                                "capitalize font-medium shrink-0",
                                e.status === "present" && "text-emerald-400",
                                e.status === "absent" && "text-red-400",
                                e.status === "late" && "text-amber-400",
                              )}
                            >
                              {statusLabels[e.status] || e.status}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </TooltipContent>
                )}
              </Tooltip>
            ))}
          </TooltipProvider>
        </div>
      </div>
    </div>
  )
}
