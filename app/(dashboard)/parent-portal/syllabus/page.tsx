"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, BookOpen, Loader2 } from "lucide-react"
import { useParentSyllabus } from "@/hooks/use-syllabus"
import type {
  ParentSyllabusChild,
  ParentSyllabusSubject,
  SyllabusTopic,
  SyllabusUnit,
} from "@/lib/api/syllabus"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"

export default function ParentSyllabusPage() {
  const { data: childrenData, isLoading } = useParentSyllabus()
  const children: ParentSyllabusChild[] = childrenData ?? []
  const [childIdx, setChildIdx] = useState(0)
  const child = children[childIdx] || null

  const subjects: ParentSyllabusSubject[] = child?.subjects || []
  const [subjectId, setSubjectId] = useState<string | null>(null)

  const activeSubjectId = useMemo(() => {
    if (subjectId && subjects.some((s: ParentSyllabusSubject) => s.subjectId === subjectId)) {
      return subjectId
    }
    const firstWithPlan = subjects.find((s: ParentSyllabusSubject) => s.plan)?.subjectId
    return firstWithPlan || subjects[0]?.subjectId || null
  }, [subjects, subjectId])

  const active = subjects.find((s: ParentSyllabusSubject) => s.subjectId === activeSubjectId)
  const plan = active?.plan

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
          <h1 className="text-2xl font-semibold tracking-tight">Syllabus</h1>
          <p className="text-sm text-muted-foreground">
            What your child is expected to cover this year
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
            {children.map((c: ParentSyllabusChild, i: number) => (
              <button
                key={c.enrollmentId}
                type="button"
                onClick={() => {
                  setChildIdx(i)
                  setSubjectId(null)
                }}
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
            {subjects.map((s: ParentSyllabusSubject) => (
              <button
                key={s.sectionSubjectId}
                type="button"
                onClick={() => setSubjectId(s.subjectId)}
                className={cn(
                  "rounded-full px-3 py-1 text-sm border transition-colors",
                  activeSubjectId === s.subjectId
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background hover:bg-muted"
                )}
              >
                {s.subjectName || "Subject"}
                {!s.plan ? " · —" : ""}
              </button>
            ))}
          </div>

          <Card>
            <CardContent className="pt-4 pb-4">
              {!plan ? (
                <div className="text-center py-10 text-muted-foreground text-sm">
                  <BookOpen className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  No published syllabus for{" "}
                  <strong>{active?.subjectName || "this subject"}</strong> yet.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold">{active?.subjectName}</h2>
                      <p className="text-sm text-muted-foreground">
                        {[child?.gradeName, child?.sectionName].filter(Boolean).join("-")}
                        {child?.academicYearName ? ` · ${child.academicYearName}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 min-w-[120px]">
                      <div className="h-1.5 w-16 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full"
                          style={{ width: `${plan.coveragePercent ?? 0}%` }}
                        />
                      </div>
                      <span className="text-sm text-muted-foreground tabular-nums">
                        {plan.coveragePercent ?? 0}%
                      </span>
                    </div>
                  </div>

                  {(plan.units || []).map((unit: SyllabusUnit) => (
                    <Card key={unit.id} className="shadow-none">
                      <CardHeader className="py-2.5 px-3 space-y-0">
                        <CardTitle className="text-sm font-medium">{unit.title}</CardTitle>
                      </CardHeader>
                      <CardContent className="px-0 pb-0 pt-0">
                        <div className="divide-y border-t">
                          {(unit.topics || []).map((t: SyllabusTopic) => (
                            <div
                              key={t.id}
                              className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                            >
                              <span className="min-w-0 truncate">{t.title}</span>
                              <Badge
                                variant="secondary"
                                className={cn(
                                  "capitalize shrink-0",
                                  t.status === "done" &&
                                    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
                                  t.status === "in_progress" &&
                                    "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                                )}
                              >
                                {t.status.replace("_", " ")}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
