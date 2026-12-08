"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, CalendarRange, Loader2 } from "lucide-react"
import { useParentThisWeekMilestones } from "@/hooks/use-milestones"
import type { ParentThisWeekChild } from "@/lib/api/milestones"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

export default function ParentMilestonesPage() {
  const { data, isLoading } = useParentThisWeekMilestones()
  const children: ParentThisWeekChild[] = data ?? []
  const [childIdx, setChildIdx] = useState(0)
  const child = children[childIdx] || null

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
          <h1 className="text-2xl font-semibold tracking-tight">This week’s focus</h1>
          <p className="text-sm text-muted-foreground">
            Weekly subject milestones for your child
          </p>
        </div>
      </div>

      {children.length === 0 ? (
        <div className="text-center py-10 text-sm text-muted-foreground">
          No active enrollments found.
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

          {child && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CalendarRange className="h-4 w-4" />
              Week {child.weekNumber} · {child.weekStart} – {child.weekEnd}
            </div>
          )}

          <div className="space-y-3">
            {(child?.subjects || []).map((s) => (
              <Card key={s.subjectId}>
                <CardContent className="pt-4 pb-4 space-y-2">
                  <h3 className="font-semibold text-sm">{s.subjectName}</h3>
                  {s.milestone ? (
                    <>
                      <Badge className="bg-indigo-100 text-indigo-800 hover:bg-indigo-100">
                        This week’s focus
                      </Badge>
                      <p className="font-medium text-sm">{s.milestone.title}</p>
                      {s.milestone.notes && (
                        <p className="text-xs text-muted-foreground">{s.milestone.notes}</p>
                      )}
                      {(s.milestone.units.length > 0 || s.milestone.topics.length > 0) && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {s.milestone.units.map((u) => (
                            <Badge
                              key={u.id}
                              variant="secondary"
                              className="bg-emerald-100 text-emerald-800"
                            >
                              Unit · {u.title}
                            </Badge>
                          ))}
                          {s.milestone.topics.map((t) => (
                            <Badge key={t.id} variant="secondary">
                              {t.unitTitle ? `${t.unitTitle} → ` : ""}
                              {t.title}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No weekly focus published for this subject.
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground pt-1">
                    Class activity:{" "}
                    {s.diaryLogs.length
                      ? s.diaryLogs.map((d) => `${d.type} — ${d.title}`).join(" · ")
                      : "No homework/classwork logged yet"}
                  </p>
                  <Button size="sm" variant="outline" asChild>
                    <Link href="/parent-portal/diary">Open diary →</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
