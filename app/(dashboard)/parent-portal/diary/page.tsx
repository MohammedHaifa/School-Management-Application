"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, BookOpen, Loader2 } from "lucide-react"
import { useParentDiary, useParentDiaryAck } from "@/hooks/use-diary"
import type { DiaryEntry, ParentDiaryChild } from "@/lib/api/diary"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

function addDaysIso(iso: string, n: number) {
  const d = new Date(iso + "T12:00:00")
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

function typeClass(type: string) {
  const map: Record<string, string> = {
    homework: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
    classwork: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
    remark: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
    general: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  }
  return map[type] || ""
}

export default function ParentDiaryPage() {
  const [range, setRange] = useState<"today" | "week">("today")
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [childIdx, setChildIdx] = useState(0)

  const filters = useMemo(() => {
    const f: Record<string, string> = {}
    if (range === "today") {
      f.fromDate = todayIso()
      f.toDate = todayIso()
    } else {
      f.fromDate = addDaysIso(todayIso(), -6)
      f.toDate = todayIso()
    }
    if (typeFilter !== "all") f.type = typeFilter
    return f
  }, [range, typeFilter])

  const { data: childrenData, isLoading } = useParentDiary(filters)
  const children: ParentDiaryChild[] = childrenData ?? []
  const ack = useParentDiaryAck()

  const child = children[childIdx] || null
  const entries: DiaryEntry[] = child?.entries || []

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary/60" />
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center gap-3">
        <Link
          href="/parent-portal"
          className="h-9 w-9 rounded-lg bg-muted/50 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Diary</h1>
          <p className="text-sm text-muted-foreground">
            Homework & notes · mark Seen and Done
          </p>
        </div>
      </div>

      {children.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground text-sm">
          No active enrollments found for your children.
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {children.map((c, i) => (
              <button
                key={c.enrollmentId}
                type="button"
                onClick={() => setChildIdx(i)}
                className={cn(
                  "rounded-full px-3 py-1 text-sm border transition-colors",
                  i === childIdx
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background hover:bg-muted"
                )}
              >
                {c.studentName}
                {c.gradeName || c.sectionName
                  ? ` · ${[c.gradeName, c.sectionName].filter(Boolean).join("-")}`
                  : ""}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ["all", "All"],
                ["homework", "Homework"],
                ["classwork", "Classwork"],
                ["remark", "Remarks"],
                ["general", "General"],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                type="button"
                onClick={() => setTypeFilter(v)}
                className={cn(
                  "rounded-full px-3 py-1 text-sm border transition-colors",
                  typeFilter === v
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background hover:bg-muted"
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRange("today")}
              className={cn(
                "rounded-full px-3 py-1 text-sm border transition-colors",
                range === "today"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background hover:bg-muted"
              )}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setRange("week")}
              className={cn(
                "rounded-full px-3 py-1 text-sm border transition-colors",
                range === "week"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background hover:bg-muted"
              )}
            >
              This week
            </button>
          </div>

          {entries.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                <BookOpen className="h-8 w-8 mx-auto mb-2 opacity-40" />
                No published diary entries for this filter.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {entries.map((e) => {
                const mine = e.myAck || { seen: false, done: false, seenAt: null, doneAt: null }
                const showDone =
                  e.type === "homework" || e.type === "classwork" || e.type === "general"
                return (
                  <Card key={e.id}>
                    <CardContent className="pt-4 pb-4 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className={cn("capitalize", typeClass(e.type))}>
                          {e.type}
                        </Badge>
                        <Badge variant="outline">
                          {e.subject?.subjectName || "Class"}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{e.entryDate}</span>
                      </div>
                      <h3 className="font-semibold text-sm">{e.title}</h3>
                      {((e.units && e.units.length > 0) || (e.topics && e.topics.length > 0)) && (
                        <div className="flex flex-wrap gap-1">
                          {(e.units || []).map((u) => (
                            <Badge key={u.id} variant="secondary" className="text-[10px] font-normal">
                              {u.title}
                            </Badge>
                          ))}
                          {(e.topics || []).map((t) => (
                            <Badge key={t.id} variant="outline" className="text-[10px] font-normal">
                              {t.unitTitle ? `${t.unitTitle} · ` : ""}
                              {t.title}
                            </Badge>
                          ))}
                        </div>
                      )}
                      {e.body && (
                        <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                          {e.body}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-3 text-xs">
                        <span className={mine.seen ? "text-emerald-600 font-medium" : "text-muted-foreground"}>
                          {mine.seen ? "✓ Seen" : "○ Not seen"}
                        </span>
                        <span className={mine.done ? "text-emerald-600 font-medium" : "text-muted-foreground"}>
                          {mine.done ? "✓ Done" : "○ Not done"}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={mine.seen || ack.isPending}
                          onClick={() => ack.mutate({ entryId: e.id, seen: true })}
                        >
                          {mine.seen ? "Seen" : "Mark seen"}
                        </Button>
                        {showDone ? (
                          <Button
                            size="sm"
                            disabled={mine.done || ack.isPending}
                            onClick={() => ack.mutate({ entryId: e.id, done: true })}
                          >
                            {mine.done ? "Marked done" : "Mark done"}
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground self-center">
                            Done not required for remarks
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
