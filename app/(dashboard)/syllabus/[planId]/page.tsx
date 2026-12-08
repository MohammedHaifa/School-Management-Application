"use client"

import { use, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { ListTree, Loader2, NotebookPen, Plus, Trash2 } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { SyllabusPlanStructure } from "@/components/syllabus/syllabus-plan-structure"
import {
  useSyllabusPlan,
  useUpdateSyllabusPlan,
  useUpdateTopicStatus,
  useDeleteSyllabusPlan,
} from "@/hooks/use-syllabus"
import { usePermission } from "@/hooks/use-permission"
import { useDiaryEntries } from "@/hooks/use-diary"
import { topicRowClass, topicStatusClass } from "@/components/syllabus/topic-status"
import type { DiaryEntry } from "@/lib/api/diary"
import type { SyllabusTopic, SyllabusTopicStatus, SyllabusUnit } from "@/lib/api/syllabus"

export default function SyllabusPlanPage({
  params,
}: {
  params: Promise<{ planId: string }>
}) {
  const { planId } = use(params)
  const router = useRouter()
  const canWrite = usePermission("syllabus:write")
  const canProgress = usePermission("syllabus:progress") || canWrite
  const canReadDiary = usePermission("diary:read")
  const canWriteDiary = usePermission("diary:write")

  const { data: plan, isLoading } = useSyllabusPlan(planId)
  const updatePlan = useUpdateSyllabusPlan()
  const updateStatus = useUpdateTopicStatus()
  const deletePlan = useDeleteSyllabusPlan()

  const [tab, setTab] = useState<"structure" | "progress">(
    canWrite ? "structure" : "progress"
  )

  const diaryFilters =
    plan?.academicYearId && plan.sectionSubject?.sectionId
      ? {
          academicYearId: plan.academicYearId,
          sectionId: plan.sectionSubject.sectionId,
          ...(plan.sectionSubject.subjectId ? { subjectId: plan.sectionSubject.subjectId } : {}),
        }
      : undefined
  const { data: diaryEntries } = useDiaryEntries(canReadDiary ? diaryFilters : undefined)

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!plan) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">
        Plan not found.{" "}
        <Link href="/syllabus" className="text-primary underline">
          Back to list
        </Link>
      </div>
    )
  }

  const label = [
    plan.sectionSubject?.section?.grade?.gradeName,
    plan.sectionSubject?.section?.sectionName,
    plan.sectionSubject?.subject?.subjectName,
  ]
    .filter(Boolean)
    .join(" · ")

  const subjectId = plan.sectionSubject?.subjectId
  const sectionId = plan.sectionSubject?.sectionId
  const gradeId = plan.sectionSubject?.section?.grade?.id
  const courseId = plan.sectionSubject?.section?.grade?.courseId
  const units = plan.units || []
  const diaryRows: DiaryEntry[] = diaryEntries || []

  const diaryHref = (extra?: { unitId?: string; topicId?: string }) => {
    const q = new URLSearchParams()
    if (plan.academicYearId) q.set("academicYearId", plan.academicYearId)
    if (courseId) q.set("courseId", courseId)
    if (gradeId) q.set("gradeId", gradeId)
    if (sectionId) q.set("sectionId", sectionId)
    if (subjectId) q.set("subjectId", subjectId)
    if (extra?.unitId) q.set("unitId", extra.unitId)
    if (extra?.topicId) q.set("topicId", extra.topicId)
    const qs = q.toString()
    return qs ? `/diary?${qs}` : "/diary"
  }

  const newDiaryHref = (extra?: { unitId?: string; topicId?: string }) => {
    const q = new URLSearchParams()
    if (plan.academicYearId) q.set("academicYearId", plan.academicYearId)
    if (courseId) q.set("courseId", courseId)
    if (gradeId) q.set("gradeId", gradeId)
    if (sectionId) q.set("sectionId", sectionId)
    if (subjectId) q.set("subjectId", subjectId)
    if (extra?.unitId) q.set("unitId", extra.unitId)
    if (extra?.topicId) q.set("topicId", extra.topicId)
    const qs = q.toString()
    return qs ? `/diary/new?${qs}` : "/diary/new"
  }

  const diaryForTopic = (topicId: string) =>
    diaryRows.filter((entry) => (entry.topicIds || []).includes(topicId))

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Syllabus", href: "/syllabus" },
          { label: label || "Plan" },
        ]}
      />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-4"
      >
        <PageHeader
          title={plan.title || label}
          description={`${plan.academicYear?.name || "—"} · ${
            plan.coveragePercent == null ? "No coverage yet" : `${plan.coveragePercent}% covered`
          } · ${units.length} chapters · ${plan.totalTopics} topics`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={plan.status === "published" ? "default" : "outline"}>
              {plan.status === "published" ? "Published" : "Draft"}
            </Badge>
            {canWrite && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    updatePlan.mutate({
                      id: planId,
                      data: {
                        status: plan.status === "published" ? "draft" : "published",
                      },
                    })
                  }
                >
                  {plan.status === "published" ? "Unpublish" : "Publish"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-destructive"
                  onClick={async () => {
                    if (!confirm("Delete this syllabus plan and all chapters/topics?")) return
                    await deletePlan.mutateAsync(planId)
                    router.push("/syllabus")
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        </PageHeader>

        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "structure" | "progress")}
        >
          <TabsList className="h-9">
            {canWrite && <TabsTrigger value="structure">Structure</TabsTrigger>}
            <TabsTrigger value="progress">Progress</TabsTrigger>
          </TabsList>

          {canWrite && (
            <TabsContent value="structure" className="mt-3">
              <SyllabusPlanStructure
                planId={planId}
                subjectId={subjectId}
                units={units}
                canWrite={canWrite}
              />
            </TabsContent>
          )}

          <TabsContent value="progress" className="mt-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2.5">
              <div>
                <div className="text-sm font-medium">Section coverage</div>
                <div className="text-xs text-muted-foreground">
                  Status is local to this section-subject plan
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex min-w-[140px] items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${plan.coveragePercent ?? 0}%` }}
                    />
                  </div>
                  <span className="w-10 text-sm tabular-nums text-muted-foreground">
                    {plan.coveragePercent ?? 0}%
                  </span>
                </div>
                {canReadDiary ? (
                  <div className="flex items-center gap-2">
                    <Button asChild variant="outline" size="sm">
                      <Link href={diaryHref()}>
                        <NotebookPen className="h-3.5 w-3.5" />
                        Open diary
                      </Link>
                    </Button>
                    {canWriteDiary ? (
                      <Button asChild size="sm">
                        <Link href={newDiaryHref()}>
                          <Plus className="h-3.5 w-3.5" />
                          Add diary
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>

            {canReadDiary && diaryRows.length > 0 ? (
              <div className="rounded-lg border bg-card px-3 py-2.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">Linked diary entries</p>
                  <Link href={diaryHref()} className="text-xs font-medium text-primary hover:underline">
                    View all
                  </Link>
                </div>
                <ul className="space-y-1.5">
                  {diaryRows.slice(0, 5).map((entry) => (
                    <li key={entry.id} className="flex items-center justify-between gap-2 text-sm">
                      <Link
                        href={`/diary/${entry.id}/edit`}
                        className="min-w-0 truncate font-medium hover:underline"
                      >
                        {entry.title}
                      </Link>
                      <span className="shrink-0 text-xs capitalize text-muted-foreground">
                        {entry.type} · {String(entry.entryDate).slice(0, 10)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {units.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No topics to track yet.
              </div>
            ) : (
              <Accordion
                type="multiple"
                defaultValue={units[0] ? [units[0].id] : []}
                className="overflow-hidden rounded-lg border bg-card"
              >
                {units.map((unit: SyllabusUnit) => {
                  const done = (unit.topics || []).filter(
                    (t: SyllabusTopic) => t.status === "done"
                  ).length
                  const total = (unit.topics || []).length
                  return (
                    <AccordionItem key={unit.id} value={unit.id}>
                      <AccordionTrigger className="px-3 py-2 hover:no-underline">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate font-semibold text-slate-900 dark:text-slate-50">
                            {unit.title}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {done}/{total} topics
                          </span>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="px-0 pb-0">
                        <div className="border-t border-sky-100 bg-sky-50/40 pl-6 dark:border-sky-900/40 dark:bg-sky-950/15">
                          {(unit.topics || []).map((t: SyllabusTopic, ti: number) => (
                            <div key={t.id} className={topicRowClass(t.status)}>
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-200 text-[11px] font-semibold tabular-nums text-sky-900 dark:bg-sky-800 dark:text-sky-50">
                                {ti + 1}
                              </span>
                              <ListTree className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-300" />
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-sm font-medium text-sky-950 dark:text-sky-50">
                                  {t.title}
                                </div>
                                {t.completedAt && (
                                  <div className="text-[11px] text-sky-700/80 dark:text-sky-300/80">
                                    Completed {new Date(t.completedAt).toLocaleDateString()}
                                  </div>
                                )}
                              </div>
                              {canReadDiary ? (
                                <Link
                                  href={
                                    canWriteDiary
                                      ? newDiaryHref({ unitId: unit.id, topicId: t.id })
                                      : diaryHref({ unitId: unit.id, topicId: t.id })
                                  }
                                  className="shrink-0 text-xs font-medium text-sky-700 hover:underline dark:text-sky-300"
                                >
                                  {diaryForTopic(t.id).length
                                    ? `Diary (${diaryForTopic(t.id).length})`
                                    : "Diary"}
                                </Link>
                              ) : null}
                              {canProgress ? (
                                <Select
                                  value={t.status}
                                  onValueChange={(v) =>
                                    updateStatus.mutate({
                                      topicId: t.id,
                                      planId,
                                      status: v as SyllabusTopicStatus,
                                    })
                                  }
                                >
                                  <SelectTrigger className="h-8 w-[130px] border-sky-200 bg-white dark:border-sky-800">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="planned">Planned</SelectItem>
                                    <SelectItem value="in_progress">In progress</SelectItem>
                                    <SelectItem value="done">Done</SelectItem>
                                  </SelectContent>
                                </Select>
                              ) : (
                                <Badge className={`capitalize ${topicStatusClass(t.status)}`}>
                                  {t.status.replace("_", " ")}
                                </Badge>
                              )}
                            </div>
                          ))}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  )
                })}
              </Accordion>
            )}
          </TabsContent>
        </Tabs>
      </motion.div>
    </>
  )
}
