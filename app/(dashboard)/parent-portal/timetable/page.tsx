"use client"

import { useState, useMemo } from "react"
import { motion } from "framer-motion"
import Link from "next/link"
import { ArrowLeft, CalendarDays, Loader2 } from "lucide-react"
import {
  useChildrenTimetable,
  type ChildTimetable,
} from "@/hooks/use-parent-portal"
import { TimetableWeekGrid } from "@/components/timetable/timetable-week-grid"
import { DownloadPdfButton } from "@/components/print/download-pdf-button"
import { printDocumentsApi } from "@/lib/api/print-documents"
import { cn } from "@/lib/utils"

export default function ParentTimetablePage() {
  const [selectedChildIndex, setSelectedChildIndex] = useState(0)

  const { data: timetables, isLoading: timetableLoading } = useChildrenTimetable()

  const children: ChildTimetable[] = timetables ?? []
  const selected: ChildTimetable | null = children[selectedChildIndex] ?? null

  const subtitle = useMemo(() => {
    if (!selected) return "Weekly class schedule"
    const parts = [
      selected.gradeName,
      selected.sectionName ? `Sec ${selected.sectionName}` : null,
      selected.academicYearName,
    ].filter(Boolean)
    return parts.length ? parts.join(" · ") : "Weekly class schedule"
  }, [selected])

  const isLoading = timetableLoading

  return (
    <div className="space-y-6 pb-16 md:pb-8">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <Link
            href="/parent-portal"
            className="h-10 w-10 rounded-xl bg-muted/50 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Timetable</h1>
            <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>
          </div>
        </div>
        {selected ? (
          <DownloadPdfButton
            className="shrink-0"
            onDownload={() => printDocumentsApi.studentTimetable(selected.studentId)}
          />
        ) : null}
      </motion.div>

      {isLoading ? (
        <div className="flex items-center justify-center py-24">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
          >
            <Loader2 className="h-10 w-10 text-primary/60" />
          </motion.div>
        </div>
      ) : children.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center justify-center py-20 text-center rounded-2xl border border-dashed border-border/60 bg-card/40"
        >
          <CalendarDays className="h-12 w-12 text-muted-foreground/40 mb-4" />
          <h3 className="text-lg font-medium text-muted-foreground">No children linked</h3>
          <p className="text-sm text-muted-foreground/70 mt-1 max-w-sm">
            When your children are linked to your parent account, their class timetable will appear here.
          </p>
        </motion.div>
      ) : (
        <>
          {children.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {children.map((child, idx) => (
                <button
                  key={child.studentId}
                  type="button"
                  onClick={() => setSelectedChildIndex(idx)}
                  className={cn(
                    "rounded-full px-4 py-1.5 text-sm font-medium border transition-colors",
                    idx === selectedChildIndex
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card/60 text-muted-foreground border-border/50 hover:bg-muted"
                  )}
                >
                  {child.studentName}
                  {child.sectionName ? (
                    <span className="ml-1 opacity-80 text-xs">({child.sectionName})</span>
                  ) : null}
                </button>
              ))}
            </div>
          )}

          {selected && (
            <motion.div
              key={selected.studentId}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-3"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{selected.studentName}</span>
                {selected.structureName ? (
                  <span>Structure: {selected.structureName}</span>
                ) : null}
                {selected.academicYearName ? (
                  <span>Year: {selected.academicYearName}</span>
                ) : null}
              </div>

              {!selected.sectionId || !selected.academicYearId ? (
                <div className="rounded-2xl border border-dashed border-border/60 bg-card/40 py-16 text-center">
                  <CalendarDays className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">
                    No active enrollment / section for this child yet.
                  </p>
                </div>
              ) : !selected.structureId && selected.periods.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border/60 bg-card/40 py-16 text-center">
                  <CalendarDays className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">
                    No timetable structure is assigned to this section yet.
                  </p>
                </div>
              ) : (
                <TimetableWeekGrid
                  periods={selected.periods}
                  entries={selected.entries}
                  mode="readonly"
                  emptyPeriodsMessage="No periods configured for this section’s timetable structure."
                />
              )}

              {selected.sectionId &&
                selected.academicYearId &&
                selected.periods.length > 0 &&
                (!selected.entries || selected.entries.length === 0) && (
                  <p className="text-xs text-muted-foreground text-center">
                    Periods are set up, but no subject slots have been assigned yet.
                  </p>
                )}
            </motion.div>
          )}
        </>
      )}

    </div>
  )
}
