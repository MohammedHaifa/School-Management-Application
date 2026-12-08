"use client"

import { useState } from "react"
import { BookOpen, Plus, Trash2, User, MapPin, Copy } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  DAYS_OF_WEEK,
  minutesToTime,
  PERIOD_TYPE_LABELS,
  type PeriodType,
} from "@/lib/api/timetable-periods"
import type { TimetableEntry } from "@/lib/api/timetable-entries"
import { toneForName } from "@/components/teacher-assignments/assignment-tones"
import { cn } from "@/lib/utils"

export type TimetableGridPeriod = {
  id: string
  name: string
  type?: string | null
  startTime: number
  endTime: number
  sortOrder?: number
}

export type TimetableGridDay = { value: number; label: string }

export type TimetableWeekGridProps = {
  periods: TimetableGridPeriod[]
  entries: TimetableEntry[] | Array<{
    id: string
    periodId: string
    dayOfWeek: number
    room?: string | null
    sectionSubject?: {
      subject?: { subjectName?: string | null } | null
    } | null
    teacherAssignment?: {
      teacher?: { fullName?: string | null } | null
    } | null
  }>
  days?: TimetableGridDay[]
  /** readonly (default) or editable staff mode */
  mode?: "readonly" | "editable"
  emptyPeriodsMessage?: string
  onEditEntry?: (entry: TimetableEntry) => void
  onDeleteEntry?: (entry: TimetableEntry) => void
  onCreateCell?: (periodId: string, dayOfWeek: number) => void
  onCopyFromMonday?: (targetDayOfWeek: number) => void
  copyingDayOfWeek?: number | null
  className?: string
}

function periodTypeColor(type?: string | null) {
  switch (type) {
    case "class":
      return "border-l-sky-500"
    case "break":
      return "border-l-amber-400"
    case "lunch":
      return "border-l-orange-500"
    case "sports":
      return "border-l-emerald-500"
    case "leisure":
      return "border-l-violet-400"
    case "study_hour":
      return "border-l-cyan-500"
    default:
      return "border-l-slate-400"
  }
}

function periodRowWash(type?: string | null) {
  switch (type) {
    case "break":
      return "bg-amber-50/70 dark:bg-amber-950/20"
    case "lunch":
      return "bg-orange-50/70 dark:bg-orange-950/20"
    case "sports":
      return "bg-emerald-50/40 dark:bg-emerald-950/15"
    default:
      return ""
  }
}

const DAY_HEADER = [
  "bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-200",
  "bg-violet-50 text-violet-800 dark:bg-violet-950/40 dark:text-violet-200",
  "bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:text-teal-200",
  "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
  "bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200",
  "bg-indigo-50 text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200",
  "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200",
]

function defaultDayValue(days: TimetableGridDay[]): number {
  const jsDay = new Date().getDay()
  const mondayBased = jsDay === 0 ? null : jsDay - 1
  if (mondayBased != null && days.some((day) => day.value === mondayBased)) {
    return mondayBased
  }
  return days[0]?.value ?? 0
}

function TimetableEntryCell({
  period,
  dayOfWeek,
  entry,
  mode,
  onEditEntry,
  onDeleteEntry,
  onCreateCell,
}: {
  period: TimetableGridPeriod
  dayOfWeek: number
  entry?: TimetableEntry
  mode: "readonly" | "editable"
  onEditEntry?: (entry: TimetableEntry) => void
  onDeleteEntry?: (entry: TimetableEntry) => void
  onCreateCell?: (periodId: string, dayOfWeek: number) => void
}) {
  const subjectName = entry?.sectionSubject?.subject?.subjectName || ""
  const tone = subjectName ? toneForName(subjectName) : null

  if (entry) {
    return (
      <div
        className={cn(
          "group relative min-h-[80px] overflow-hidden rounded-lg border p-2.5",
          tone?.card || "bg-card",
          mode === "editable" && "transition-all hover:shadow-md",
        )}
      >
        <div className={cn("absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r", tone?.bar)} />
        {mode === "editable" && onEditEntry ? (
          <button
            type="button"
            onClick={() => onEditEntry(entry)}
            className="absolute inset-0 z-0 rounded-lg cursor-pointer"
            aria-label="Edit entry"
          />
        ) : null}
        <div className="relative z-[1] space-y-1.5 pointer-events-none">
          <div className="flex items-start justify-between gap-1">
            <Badge
              variant="secondary"
              className={cn(
                "max-w-[120px] truncate text-xs font-medium ring-1 ring-inset",
                tone?.chip,
              )}
            >
              <BookOpen className="mr-1 h-3 w-3 shrink-0" />
              {entry.sectionSubject?.subject?.subjectName || "N/A"}
            </Badge>
            {mode === "editable" && onDeleteEntry ? (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  onDeleteEntry(entry)
                }}
                className="pointer-events-auto shrink-0 rounded p-0.5 opacity-100 transition-opacity hover:bg-destructive/10 md:opacity-0 md:group-hover:opacity-100"
                aria-label="Delete entry"
              >
                <Trash2 className="h-3.5 w-3.5 text-destructive hover:text-destructive/80" />
              </button>
            ) : null}
          </div>
          {entry.teacherAssignment?.teacher ? (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <User className="h-3 w-3 shrink-0" />
              <span className="truncate">{entry.teacherAssignment.teacher.fullName}</span>
            </div>
          ) : null}
          {entry.room ? (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">{entry.room}</span>
            </div>
          ) : null}
        </div>
      </div>
    )
  }

  if (period.type === "break" || period.type === "lunch") {
    return (
      <div
        className={cn(
          "flex min-h-[80px] items-center justify-center rounded-lg border border-dashed text-xs font-medium",
          period.type === "lunch"
            ? "border-orange-200 bg-orange-50/80 text-orange-700 dark:border-orange-900/50 dark:bg-orange-950/30 dark:text-orange-200"
            : "border-amber-200 bg-amber-50/80 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200",
        )}
      >
        {PERIOD_TYPE_LABELS[period.type as PeriodType] || period.name}
      </div>
    )
  }

  if (mode === "editable" && onCreateCell) {
    return (
      <button
        type="button"
        onClick={() => onCreateCell(period.id, dayOfWeek)}
        className="flex items-center justify-center w-full min-h-[80px] rounded-lg border border-dashed border-muted-foreground/20 hover:border-primary/50 hover:bg-primary/5 transition-all text-muted-foreground/50 hover:text-primary/70"
        aria-label="Add entry"
      >
        <Plus className="h-5 w-5" />
      </button>
    )
  }

  return (
    <div className="flex items-center justify-center w-full min-h-[80px] rounded-lg border border-dashed border-muted-foreground/10 text-muted-foreground/30 text-xs">
      —
    </div>
  )
}

export function TimetableWeekGrid({
  periods,
  entries,
  days = DAYS_OF_WEEK,
  mode = "readonly",
  emptyPeriodsMessage = "No periods found for this timetable structure.",
  onEditEntry,
  onDeleteEntry,
  onCreateCell,
  onCopyFromMonday,
  copyingDayOfWeek = null,
  className,
}: TimetableWeekGridProps) {
  const sortedPeriods = [...periods].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
  )

  const getEntryForCell = (periodId: string, dayOfWeek: number) =>
    entries.find((e) => e.periodId === periodId && e.dayOfWeek === dayOfWeek)

  const [selectedDay, setSelectedDay] = useState(() => defaultDayValue(days))
  const activeDay = days.some((day) => day.value === selectedDay)
    ? selectedDay
    : (days[0]?.value ?? 0)
  const activeDayMeta = days.find((day) => day.value === activeDay)

  return (
    <div className={className}>
      <div className="space-y-3 md:hidden">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {days.map((day) => (
            <button
              key={day.value}
              type="button"
              onClick={() => setSelectedDay(day.value)}
              className={cn(
                "shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                day.value === activeDay
                  ? cn("ring-2 ring-primary/25", DAY_HEADER[day.value] || "bg-muted text-foreground")
                  : "bg-muted/70 text-muted-foreground hover:bg-muted",
              )}
            >
              {day.label.slice(0, 3)}
            </button>
          ))}
        </div>
        {mode === "editable" && onCopyFromMonday && activeDay !== 0 ? (
          <button
            type="button"
            onClick={() => onCopyFromMonday(activeDay)}
            disabled={copyingDayOfWeek !== null}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <Copy className="h-3 w-3" />
            {copyingDayOfWeek === activeDay
              ? "Copying…"
              : `Copy Monday to ${activeDayMeta?.label ?? "day"}`}
          </button>
        ) : null}
        {sortedPeriods.length === 0 ? (
          <div className="rounded-xl border border-border/70 px-4 py-12 text-center text-sm text-muted-foreground">
            {emptyPeriodsMessage}
          </div>
        ) : (
          <div className="space-y-2">
            {sortedPeriods.map((period) => (
              <div
                key={period.id}
                className={cn(
                  "overflow-hidden rounded-xl border border-border/70",
                  periodRowWash(period.type),
                )}
              >
                <div
                  className={cn(
                    "flex items-center justify-between gap-2 border-l-4 px-3 py-2",
                    periodTypeColor(period.type),
                  )}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{period.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {minutesToTime(period.startTime)} - {minutesToTime(period.endTime)}
                    </p>
                  </div>
                  {period.type ? (
                    <Badge variant="outline" className="h-auto px-1.5 py-0 text-[10px]">
                      {PERIOD_TYPE_LABELS[period.type as PeriodType] || period.type}
                    </Badge>
                  ) : null}
                </div>
                <div className="p-2">
                  <TimetableEntryCell
                    period={period}
                    dayOfWeek={activeDay}
                    entry={getEntryForCell(period.id, activeDay) as TimetableEntry | undefined}
                    mode={mode}
                    onEditEntry={onEditEntry}
                    onDeleteEntry={onDeleteEntry}
                    onCreateCell={onCreateCell}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="hidden overflow-x-auto rounded-xl border border-border/70 shadow-sm md:block">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 min-w-[140px] border-r bg-slate-100 px-4 py-3 text-left text-sm font-semibold text-slate-700 dark:bg-slate-900 dark:text-slate-200">
              Period / Day
            </th>
            {days.map((day) => (
              <th
                key={day.value}
                className={cn(
                  "min-w-[160px] border-r px-4 py-3 text-center text-sm font-semibold last:border-r-0",
                  DAY_HEADER[day.value] || "bg-muted/50 text-muted-foreground",
                )}
              >
                <div className="flex flex-col items-center gap-1">
                  <span>{day.label}</span>
                  {mode === "editable" && onCopyFromMonday && day.value !== 0 ? (
                    <button
                      type="button"
                      onClick={() => onCopyFromMonday(day.value)}
                      disabled={copyingDayOfWeek !== null}
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                      title={`Copy Monday periods to ${day.label}`}
                    >
                      <Copy className="h-3 w-3" />
                      {copyingDayOfWeek === day.value ? "Copying…" : "Copy from Monday"}
                    </button>
                  ) : null}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sortedPeriods.length === 0 ? (
            <tr>
              <td
                colSpan={days.length + 1}
                className="px-4 py-12 text-center text-muted-foreground"
              >
                {emptyPeriodsMessage}
              </td>
            </tr>
          ) : (
            sortedPeriods.map((period, periodIndex) => (
              <tr
                key={period.id}
                className={cn(
                  "border-t transition-colors",
                  periodRowWash(period.type) || (periodIndex % 2 === 0 ? "bg-background" : "bg-muted/10"),
                )}
              >
                <td
                  className={cn(
                    "sticky left-0 z-10 bg-inherit px-4 py-3 border-r border-l-4",
                    periodTypeColor(period.type)
                  )}
                >
                  <div className="flex flex-col">
                    <span className="font-medium text-sm">{period.name}</span>
                    <span className="text-xs text-muted-foreground font-mono">
                      {minutesToTime(period.startTime)} -{" "}
                      {minutesToTime(period.endTime)}
                    </span>
                    {period.type ? (
                      <Badge
                        variant="outline"
                        className="mt-1 text-[10px] px-1.5 py-0 h-auto w-fit"
                      >
                        {PERIOD_TYPE_LABELS[period.type as PeriodType] ||
                          period.type}
                      </Badge>
                    ) : null}
                  </div>
                </td>
                {days.map((day) => (
                    <td
                      key={`${period.id}-${day.value}`}
                      className="px-2 py-2 border-r last:border-r-0"
                    >
                      <TimetableEntryCell
                        period={period}
                        dayOfWeek={day.value}
                        entry={getEntryForCell(period.id, day.value) as TimetableEntry | undefined}
                        mode={mode}
                        onEditEntry={onEditEntry}
                        onDeleteEntry={onDeleteEntry}
                        onCreateCell={onCreateCell}
                      />
                    </td>
                  ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
      </div>
    </div>
  )
}

export default TimetableWeekGrid
