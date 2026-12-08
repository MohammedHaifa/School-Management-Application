"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { SyllabusCoveragePicker } from "@/components/syllabus/syllabus-coverage-picker"
import { useSectionSubjects } from "@/hooks/use-section-subjects"
import { useCreateDiaryEntry, useUpdateDiaryEntry } from "@/hooks/use-diary"
import {
  useMilestones,
  useMilestoneWeeks,
  useSyllabusOptionsForMilestone,
} from "@/hooks/use-milestones"
import type { DiaryEntry, DiaryEntryType } from "@/lib/api/diary"
import type { SectionSubject } from "@/lib/api/section-subjects"
import { Loader2 } from "lucide-react"

const TYPES: { value: DiaryEntryType; label: string }[] = [
  { value: "homework", label: "Homework" },
  { value: "classwork", label: "Classwork" },
  { value: "remark", label: "Remark" },
  { value: "general", label: "General" },
]

export interface DiaryEntryFormDefaults {
  courseId?: string
  gradeId?: string
  sectionId?: string
  entryDate?: string
  subjectId?: string
  unitIds?: string[]
  topicIds?: string[]
}

interface Props {
  academicYearId: string
  academicYearName?: string
  academicYearStart?: string
  academicYearEnd?: string
  entry?: DiaryEntry | null
  defaults?: DiaryEntryFormDefaults
  onSaved: () => void
  onCancel: () => void
}

export function DiaryEntryForm({
  academicYearId,
  academicYearName,
  academicYearStart,
  academicYearEnd,
  entry,
  defaults,
  onSaved,
  onCancel,
}: Props) {
  const createEntry = useCreateDiaryEntry()
  const updateEntry = useUpdateDiaryEntry()
  const isEdit = !!entry

  const [courseId, setCourseId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")
  const [subjectId, setSubjectId] = useState<string>("__none")
  const [entryDate, setEntryDate] = useState("")
  const [type, setType] = useState<DiaryEntryType>("homework")
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [unitIds, setUnitIds] = useState<string[]>([])
  const [topicIds, setTopicIds] = useState<string[]>([])
  const [titleTouched, setTitleTouched] = useState(false)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    if (entry) {
      setSectionId(entry.sectionId)
      setGradeId(entry.section?.grade?.id || "")
      setCourseId(entry.section?.grade?.courseId || "")
      setSubjectId(entry.subjectId || "__none")
      setEntryDate(entry.entryDate)
      setType(entry.type)
      setTitle(entry.title)
      setBody(entry.body || "")
      setUnitIds(entry.unitIds || [])
      setTopicIds(entry.topicIds || [])
      setTitleTouched(true)
    } else {
      setSectionId(defaults?.sectionId || "")
      setGradeId(defaults?.gradeId || "")
      setCourseId(defaults?.courseId || "")
      setSubjectId(defaults?.subjectId || "__none")
      setEntryDate(defaults?.entryDate || new Date().toISOString().slice(0, 10))
      setType("homework")
      setTitle("")
      setBody("")
      setUnitIds(defaults?.unitIds || [])
      setTopicIds(defaults?.topicIds || [])
      setTitleTouched(false)
    }
    setHydrated(true)
  }, [
    entry?.id,
    defaults?.courseId,
    defaults?.gradeId,
    defaults?.sectionId,
    defaults?.entryDate,
    defaults?.subjectId,
    defaults?.unitIds,
    defaults?.topicIds,
  ])

  const ssFilters = useMemo(() => {
    const f: Record<string, string> = {}
    if (sectionId) f.sectionId = sectionId
    else if (gradeId) f.gradeId = gradeId
    return f
  }, [sectionId, gradeId])

  const { data: sectionSubjectsData } = useSectionSubjects(
    sectionId ? ssFilters : undefined
  )
  const sectionSubjects = (sectionSubjectsData || []) as SectionSubject[]

  const resolvedSubjectId = subjectId === "__none" ? "" : subjectId
  const syllabusParams =
    hydrated && academicYearId && sectionId && resolvedSubjectId
      ? { academicYearId, sectionId, subjectId: resolvedSubjectId }
      : null
  const { data: syllabusOptions, isLoading: syllabusLoading } =
    useSyllabusOptionsForMilestone(syllabusParams)
  const { data: weeksData } = useMilestoneWeeks(academicYearId || null)
  const { data: milestones } = useMilestones(syllabusParams)

  const weekForDate = useMemo(() => {
    const weeks = weeksData?.weeks || []
    return weeks.find((w) => entryDate >= w.startDate && entryDate <= w.endDate) || null
  }, [weeksData, entryDate])

  const weekMilestone = useMemo(() => {
    if (!weekForDate || !milestones?.length) return null
    return milestones.find((m) => m.weekNumber === weekForDate.weekNumber) || null
  }, [weekForDate, milestones])

  useEffect(() => {
    if (!hydrated || isEdit) return
    if (type !== "homework" && type !== "classwork") return
    if (!weekMilestone) return
    if (unitIds.length || topicIds.length) return
    const nextUnits = weekMilestone.unitIds || []
    const nextTopics = weekMilestone.topicIds || []
    if (!nextUnits.length && !nextTopics.length) return
    setUnitIds(nextUnits)
    setTopicIds(nextTopics)
    if (!titleTouched && !title.trim() && weekMilestone.title) {
      setTitle(weekMilestone.title)
    }
  }, [hydrated, isEdit, type, weekMilestone, unitIds.length, topicIds.length, titleTouched, title])

  const fillTitleFromLinks = (nextUnitIds: string[], nextTopicIds: string[]) => {
    if (titleTouched) return
    const unitNames = (syllabusOptions?.units || [])
      .filter((u) => nextUnitIds.includes(u.id))
      .map((u) => u.title)
    const topicNames = (syllabusOptions?.topics || [])
      .filter((t) => nextTopicIds.includes(t.id))
      .map((t) => t.title)
    const names = [...unitNames, ...topicNames]
    if (names.length) setTitle(names.slice(0, 4).join(", "))
  }

  const pending = createEntry.isPending || updateEntry.isPending
  const canSubmit = !!academicYearId && !!sectionId && !!entryDate && !!title.trim()

  const save = async (status: "draft" | "published") => {
    if (!canSubmit) return
    const payload = {
      academicYearId,
      sectionId,
      subjectId: subjectId === "__none" ? null : subjectId,
      entryDate,
      type,
      title: title.trim(),
      body: body.trim() || null,
      status,
      unitIds: subjectId === "__none" ? [] : unitIds,
      topicIds: subjectId === "__none" ? [] : topicIds,
    }
    try {
      if (isEdit && entry) {
        await updateEntry.mutateAsync({ id: entry.id, data: payload })
      } else {
        await createEntry.mutateAsync(payload)
      }
      onSaved()
    } catch {
      // toast in hook
    }
  }

  return (
    <Card className="max-w-3xl">
      <CardContent className="space-y-5 pt-6">
        <p className="text-xs text-muted-foreground rounded-md border-l-2 border-primary/50 bg-muted/30 px-3 py-2">
          Academic year: <strong>{academicYearName || "—"}</strong>. Parents see this only
          after publish. They can mark Seen and Done.
        </p>

        {!isEdit && (
          <HierarchicalFilter
            filters={["courses", "grades", "sections"]}
            values={{ courseId, gradeId, sectionId }}
            onChange={(v) => {
              setCourseId(v.courseId || "")
              setGradeId(v.gradeId || "")
              setSectionId(v.sectionId || "")
              setSubjectId("__none")
              setUnitIds([])
              setTopicIds([])
            }}
            required={{ sectionId: true }}
            persistFilters={false}
            autoSelectFirst={false}
            compact
          />
        )}

        {isEdit && (
          <div className="text-sm text-muted-foreground">
            {entry?.section?.grade?.gradeName} · {entry?.section?.sectionName}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Date</Label>
            <Input
              type="date"
              value={entryDate}
              min={academicYearStart?.slice(0, 10)}
              max={academicYearEnd?.slice(0, 10)}
              onChange={(e) => {
                const next = e.target.value
                const min = academicYearStart?.slice(0, 10)
                const max = academicYearEnd?.slice(0, 10)
                if (min && next < min) {
                  setEntryDate(min)
                  return
                }
                if (max && next > max) {
                  setEntryDate(max)
                  return
                }
                setEntryDate(next)
              }}
            />
          </div>
          <div className="space-y-2">
            <Label>Type</Label>
            <Select value={type} onValueChange={(v) => setType(v as DiaryEntryType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Subject (optional)</Label>
          <Select
            value={subjectId}
            onValueChange={(v) => {
              setSubjectId(v)
              setUnitIds([])
              setTopicIds([])
            }}
            disabled={!sectionId && !isEdit}
          >
            <SelectTrigger>
              <SelectValue placeholder="Class-level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none">Class-level (no subject)</SelectItem>
              {sectionSubjects.map((ss) => (
                <SelectItem key={ss.id} value={ss.subjectId}>
                  {ss.subject?.subjectName}
                </SelectItem>
              ))}
              {isEdit &&
                entry?.subjectId &&
                !sectionSubjects.some((s) => s.subjectId === entry.subjectId) && (
                  <SelectItem value={entry.subjectId}>
                    {entry.subject?.subjectName || "Subject"}
                  </SelectItem>
                )}
            </SelectContent>
          </Select>
        </div>

        {resolvedSubjectId ? (
          <div className="space-y-2">
            <Label>Chapters & topics</Label>
            <p className="text-xs text-muted-foreground">
              Pick from this subject’s syllabus. Homework/classwork on these tags
              closes the weekly milestone gap.
            </p>
            <SyllabusCoveragePicker
              options={syllabusOptions}
              loading={syllabusLoading}
              unitIds={unitIds}
              topicIds={topicIds}
              suggestion={
                weekMilestone
                  ? {
                      title: weekMilestone.title,
                      weekNumber: weekMilestone.weekNumber,
                      unitIds: weekMilestone.unitIds || [],
                      topicIds: weekMilestone.topicIds || [],
                    }
                  : null
              }
              onChange={({ unitIds: nextUnits, topicIds: nextTopics }) => {
                setUnitIds(nextUnits)
                setTopicIds(nextTopics)
                fillTitleFromLinks(nextUnits, nextTopics)
              }}
            />
          </div>
        ) : (
          <p className="text-xs text-muted-foreground rounded-md border px-3 py-2">
            Choose a subject to tag syllabus chapters and topics. Class-level notes stay
            free text.
          </p>
        )}

        <div className="space-y-2">
          <Label>Title</Label>
          <Input
            value={title}
            maxLength={80}
            onChange={(e) => {
              setTitle(e.target.value)
              setTitleTouched(true)
            }}
            placeholder="e.g. Complete exercise 5.2"
          />
        </div>

        <div className="space-y-2">
          <Label>Details</Label>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="What to do / what was covered / remark…"
            rows={5}
          />
        </div>
      </CardContent>

      <CardFooter className="flex flex-wrap justify-end gap-2 border-t px-6 py-4">
        <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={!canSubmit || pending}
          onClick={() => save("draft")}
        >
          {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save draft
        </Button>
        <Button type="button" disabled={!canSubmit || pending} onClick={() => save("published")}>
          {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Publish
        </Button>
      </CardFooter>
    </Card>
  )
}
