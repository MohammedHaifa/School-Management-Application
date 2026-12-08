"use client"

import { useState, useCallback } from "react"
import { motion } from "framer-motion"
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  FileText,
  Loader2,
  Save,
  User,
  X,
} from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useExamSchedules, useScheduleMarksGrid, useUpsertStudentScheduleMarks } from "@/hooks/use-exams"
import { toast } from "@/components/ui/sonner"
import type {
  MarksGridPaper,
  MarksGridStudent,
  PaperBreakupTemplateItem,
} from "@/lib/api/exams"

interface TopicRow {
  /** Stable key for React; template topicId or index-based */
  key: string
  unitId: string | null
  topicId: string | null
  unitTitle: string | null
  title: string
  maxMarks: number
  source: "syllabus" | "other"
  /** Obtained marks as string for controlled input */
  marks: string
}

interface MarksInputEntry {
  marksObtained: string
  isAbsent: boolean
  topics: TopicRow[]
  /** Paper has a defined breakup template */
  hasTemplate: boolean
  breakupBase: Record<string, unknown>
}

function parseScore(value: string): number | null {
  if (value.trim() === "") return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function topicObtainedSum(topics: TopicRow[]) {
  return topics.reduce((total, topic) => {
    const value = parseScore(topic.marks)
    return value === null ? total : total + value
  }, 0)
}

function normalizeTemplate(
  template: PaperBreakupTemplateItem[] | null | undefined
): PaperBreakupTemplateItem[] {
  if (!Array.isArray(template) || template.length === 0) return []
  return [...template].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
}

/**
 * Build topic rows from paper template, merging any previously saved obtained marks.
 */
function buildTopicRows(
  paper: MarksGridPaper,
  existingBreakup: Record<string, unknown> | null | undefined
): TopicRow[] {
  const template = normalizeTemplate(paper.breakupTemplate)
  if (template.length === 0) return []

  const source =
    existingBreakup && typeof existingBreakup === "object" && !Array.isArray(existingBreakup)
      ? existingBreakup
      : {}
  const rawTopics = Array.isArray(source.topics) ? source.topics : []
  const savedByTopicId = new Map<string, Record<string, unknown>>()
  const savedByTitle = new Map<string, Record<string, unknown>>()

  rawTopics.forEach((item) => {
    if (!item || typeof item !== "object") return
    const row = item as Record<string, unknown>
    if (typeof row.topicId === "string" && row.topicId) {
      savedByTopicId.set(row.topicId, row)
    }
    const title = String(row.title || row.topic || "")
      .trim()
      .toLowerCase()
    if (title) savedByTitle.set(title, row)
  })

  return template.map((item, index) => {
    const saved =
      (item.topicId ? savedByTopicId.get(item.topicId) : undefined) ||
      savedByTitle.get(item.title.trim().toLowerCase())

    let marks = ""
    if (saved) {
      if (typeof saved.marks === "number" || typeof saved.marks === "string") {
        marks = String(saved.marks)
      }
    }

    return {
      key: item.topicId || `tpl-${index}-${item.title}`,
      unitId: item.unitId ?? null,
      topicId: item.topicId ?? null,
      unitTitle: item.unitTitle ?? null,
      title: item.title,
      maxMarks: Number(item.maxMarks) || 0,
      source: item.source === "syllabus" && item.topicId ? "syllabus" : "other",
      marks,
    }
  })
}

function leftoverBreakupBase(
  existingBreakup: Record<string, unknown> | null | undefined
): Record<string, unknown> {
  if (!existingBreakup || typeof existingBreakup !== "object" || Array.isArray(existingBreakup)) {
    return {}
  }
  const base = { ...existingBreakup }
  delete base.topics
  return base
}

export default function MarksEntryPage() {
  const [filterValues, setFilterValues] = useState<{
    courseId?: string
    gradeId?: string
    sectionId?: string
  }>({})
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>("")

  const [selectedStudent, setSelectedStudent] = useState<MarksGridStudent | null>(null)
  const [marksInput, setMarksInput] = useState<Record<string, MarksInputEntry>>({})
  const [expandedPaperId, setExpandedPaperId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const selectedCourseId = filterValues.courseId || ""
  const selectedGradeId = filterValues.gradeId || ""
  const selectedSectionId = filterValues.sectionId || ""

  const { data: schedules } = useExamSchedules(
    selectedSectionId ? { sectionId: selectedSectionId } : {},
  )
  const { data: marksGrid, isLoading: gridLoading } = useScheduleMarksGrid(
    selectedScheduleId || null,
  )
  const upsertMarks = useUpsertStudentScheduleMarks()

  const schedulesWithPapers = (schedules || []).filter(
    (s: { papers?: unknown[] }) => (s.papers?.length || 0) > 0,
  )

  const clearMarksContext = () => {
    setSelectedScheduleId("")
    setSelectedStudent(null)
    setMarksInput({})
    setExpandedPaperId(null)
  }

  const handleFilterChange = (values: {
    courseId?: string
    gradeId?: string
    sectionId?: string
  }) => {
    const hierarchyChanged =
      (values.courseId || "") !== selectedCourseId ||
      (values.gradeId || "") !== selectedGradeId ||
      (values.sectionId || "") !== selectedSectionId

    setFilterValues(values)
    if (hierarchyChanged) {
      clearMarksContext()
    }
  }

  const handleScheduleChange = (value: string) => {
    setSelectedScheduleId(value)
    setSelectedStudent(null)
    setMarksInput({})
    setExpandedPaperId(null)
  }

  const handleSelectStudent = (student: MarksGridStudent) => {
    setSelectedStudent(student)
    const initial: Record<string, MarksInputEntry> = {}

    for (const paper of marksGrid?.papers || []) {
      const existingMark = student.marks.find((m) => m.paperId === paper.paperId)
      const template = normalizeTemplate(paper.breakupTemplate)
      const hasTemplate = template.length > 0
      const topics = buildTopicRows(paper, existingMark?.breakup)
      const topicSum = topicObtainedSum(topics)

      let marksObtained = ""
      if (existingMark?.isAbsent) {
        marksObtained = ""
      } else if (hasTemplate) {
        // Official total follows topic sum when template exists
        if (topics.some((t) => parseScore(t.marks) !== null)) {
          marksObtained = String(topicSum)
        } else if (
          existingMark?.marksObtained != null &&
          Number.isFinite(Number(existingMark.marksObtained))
        ) {
          marksObtained = String(existingMark.marksObtained)
        }
      } else if (
        existingMark?.marksObtained != null &&
        Number.isFinite(Number(existingMark.marksObtained))
      ) {
        marksObtained = String(existingMark.marksObtained)
      }

      initial[paper.paperId] = {
        marksObtained,
        isAbsent: existingMark?.isAbsent ?? false,
        topics,
        hasTemplate,
        breakupBase: leftoverBreakupBase(existingMark?.breakup),
      }
    }

    setMarksInput(initial)
    // Auto-expand first paper with template or first paper
    const first = marksGrid?.papers?.[0]
    setExpandedPaperId(first?.paperId ?? null)
  }

  const handleMarksChange = (paperId: string, value: string) => {
    setMarksInput((prev) => {
      const current = prev[paperId]
      if (!current || current.hasTemplate) return prev
      return {
        ...prev,
        [paperId]: { ...current, marksObtained: value },
      }
    })
  }

  const handleAbsentToggle = (paperId: string) => {
    setMarksInput((prev) => ({
      ...prev,
      [paperId]: { ...prev[paperId], isAbsent: !prev[paperId]?.isAbsent },
    }))
  }

  const updateTopicMarks = (paperId: string, topicKey: string, value: string) => {
    setMarksInput((prev) => {
      const current = prev[paperId]
      if (!current) return prev
      const topics = current.topics.map((t) =>
        t.key === topicKey ? { ...t, marks: value } : t,
      )
      const marksObtained = current.hasTemplate
        ? topics.some((t) => parseScore(t.marks) !== null)
          ? String(topicObtainedSum(topics))
          : ""
        : current.marksObtained

      return {
        ...prev,
        [paperId]: { ...current, topics, marksObtained },
      }
    })
  }

  const handleSaveMarks = useCallback(async () => {
    if (!selectedScheduleId || !selectedStudent) return

    for (const paper of marksGrid?.papers || []) {
      const input = marksInput[paper.paperId]
      if (!input || input.isAbsent) continue

      if (input.hasTemplate) {
        for (const topic of input.topics) {
          const obtained = parseScore(topic.marks)
          if (obtained === null) continue
          if (obtained < 0) {
            toast.error(`${paper.subjectName}: “${topic.title}” cannot be negative`)
            setExpandedPaperId(paper.paperId)
            return
          }
          if (obtained > topic.maxMarks) {
            toast.error(
              `${paper.subjectName}: “${topic.title}” cannot exceed ${topic.maxMarks}`,
            )
            setExpandedPaperId(paper.paperId)
            return
          }
        }

        const total = topicObtainedSum(input.topics)
        if (total > paper.maxMarks) {
          toast.error(
            `${paper.subjectName}: topic total ${total} exceeds max ${paper.maxMarks}`,
          )
          setExpandedPaperId(paper.paperId)
          return
        }
      } else {
        const obtained = parseScore(input.marksObtained)
        if (obtained !== null && (obtained < 0 || obtained > paper.maxMarks)) {
          toast.error(`${paper.subjectName} marks must be between 0 and ${paper.maxMarks}`)
          setExpandedPaperId(paper.paperId)
          return
        }
      }
    }

    setSaving(true)
    try {
      const papers: MarksGridPaper[] = marksGrid?.papers || []
      const marks = papers.map((paper: MarksGridPaper) => {
        const input = marksInput[paper.paperId]
        const isAbsent = input?.isAbsent ?? false

        if (isAbsent) {
          return {
            paperId: paper.paperId,
            marksObtained: null,
            isAbsent: true,
            breakup: null,
          }
        }

        if (input?.hasTemplate) {
          const completedTopics = input.topics
            .filter((t) => parseScore(t.marks) !== null)
            .map((t) => ({
              unitId: t.unitId,
              topicId: t.topicId,
              unitTitle: t.unitTitle,
              topic: t.title,
              title: t.title,
              marks: Number(t.marks),
              maxMarks: t.maxMarks,
              source: t.source,
            }))

          const hasAny = input.topics.some((t) => parseScore(t.marks) !== null)
          const total = topicObtainedSum(input.topics)

          return {
            paperId: paper.paperId,
            marksObtained: hasAny ? total : null,
            isAbsent: false,
            breakup:
              completedTopics.length > 0
                ? {
                    ...(input.breakupBase || {}),
                    topics: completedTopics,
                  }
                : Object.keys(input.breakupBase || {}).length > 0
                  ? { ...input.breakupBase, topics: [] }
                  : null,
          }
        }

        const official = parseScore(input?.marksObtained ?? "")
        return {
          paperId: paper.paperId,
          marksObtained: official,
          isAbsent: false,
          breakup: null,
        }
      })

      await upsertMarks.mutateAsync({
        scheduleId: selectedScheduleId,
        enrollmentId: selectedStudent.enrollmentId,
        data: { marks },
      })
    } catch (error: any) {
      toast.error(error.message || "Failed to save marks")
    } finally {
      setSaving(false)
    }
  }, [selectedScheduleId, selectedStudent, marksInput, marksGrid, upsertMarks])

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <PageHeader
        title="Marks Entry"
        description="Select course, grade, section, and exam. Topic rows come from each paper’s mark shares."
      />

      <Card className="gap-0 py-0">
        <CardHeader className="px-5 pb-3 pt-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="h-4 w-4" />
            Select Section & Exam
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 px-5 pb-4">
          <HierarchicalFilter
            filters={["courses", "grades", "sections"]}
            values={filterValues}
            onChange={handleFilterChange}
            labels={{
              courseId: "Course",
              gradeId: "Grade",
              sectionId: "Section",
            }}
            compact
          />

          <div className="max-w-md space-y-1.5">
            <Label className="flex items-center gap-1.5 text-xs">
              <FileText className="h-3.5 w-3.5 text-muted-foreground" />
              Exam Schedule
            </Label>
            <Select
              value={selectedScheduleId}
              onValueChange={handleScheduleChange}
              disabled={!selectedSectionId}
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={selectedSectionId ? "Select exam" : "Select section first"}
                />
              </SelectTrigger>
              <SelectContent>
                {schedulesWithPapers.map(
                  (schedule: {
                    id: string
                    name: string
                    endDate: string
                    exam?: { name?: string } | null
                  }) => (
                    <SelectItem key={schedule.id} value={schedule.id}>
                      {schedule.exam?.name || schedule.name} -{" "}
                      {new Date(schedule.endDate).toLocaleDateString()}
                    </SelectItem>
                  ),
                )}
                {schedulesWithPapers.length === 0 && selectedSectionId && (
                  <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                    No exam schedules found for this section
                  </div>
                )}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {selectedScheduleId && (
        <>
          {gridLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : marksGrid ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
              <Card className="gap-0 overflow-hidden py-0 lg:col-span-1">
                <CardHeader className="border-b border-border/60 px-4 py-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <User className="h-4 w-4" />
                    Students ({marksGrid.students.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="max-h-[calc(100vh-22rem)] overflow-y-auto scrollbar-thin">
                    {marksGrid.students.map((student: MarksGridStudent) => (
                      <button
                        key={student.enrollmentId}
                        onClick={() => handleSelectStudent(student)}
                        className={`w-full border-b px-3.5 py-2.5 text-left transition-colors hover:bg-muted/50 ${
                          selectedStudent?.enrollmentId === student.enrollmentId
                            ? "border-l-2 border-l-primary bg-primary/10"
                            : ""
                        }`}
                      >
                        <div className="text-sm font-medium">{student.studentName}</div>
                        <div className="text-xs text-muted-foreground">
                          Roll: {student.rollNumber}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {student.marks.map((m) => {
                            const paper = marksGrid.papers.find(
                              (p: MarksGridPaper) => p.paperId === m.paperId,
                            )
                            return (
                              <Badge
                                key={m.paperId}
                                variant={m.marksObtained != null ? "default" : "outline"}
                                className="px-1.5 py-0 text-[10px]"
                              >
                                {paper?.subjectName?.slice(0, 3)}: {m.marksObtained ?? "-"}
                              </Badge>
                            )
                          })}
                        </div>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card className="gap-0 overflow-hidden py-0 lg:col-span-3">
                <CardHeader className="border-b border-border/60 bg-gradient-to-r from-blue-50/70 via-transparent to-violet-50/60 px-5 py-4 dark:from-blue-950/20 dark:to-violet-950/20">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-100 to-violet-100 text-blue-600 ring-1 ring-blue-200/70 dark:from-blue-950/70 dark:to-violet-950/60 dark:text-blue-400 dark:ring-blue-800/50">
                        <FileText className="h-[18px] w-[18px]" />
                      </div>
                      <div className="min-w-0">
                        <CardTitle className="truncate text-base leading-5">
                          {selectedStudent ? (
                            <>Marks for {selectedStudent.studentName}</>
                          ) : (
                            "Select a student"
                          )}
                        </CardTitle>
                        {selectedStudent && (
                          <CardDescription className="mt-1 text-xs">
                            Roll: {selectedStudent.rollNumber} · Topic rows auto-load from each
                            paper’s mark shares
                          </CardDescription>
                        )}
                      </div>
                    </div>
                    {selectedStudent && (
                      <Button onClick={handleSaveMarks} disabled={saving} size="sm">
                        {saving ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Save className="mr-2 h-4 w-4" />
                        )}
                        Save Marks
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="max-h-[calc(100vh-22rem)] overflow-y-auto px-3.5 py-3.5 scrollbar-thin sm:px-4">
                  {!selectedStudent ? (
                    <div className="py-12 text-center text-muted-foreground">
                      <User className="mx-auto mb-3 h-12 w-12 opacity-50" />
                      <p>Select a student from the list to enter marks</p>
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {marksGrid.papers.map((paper: MarksGridPaper) => {
                        const input = marksInput[paper.paperId] || {
                          marksObtained: "",
                          isAbsent: false,
                          topics: [],
                          hasTemplate: normalizeTemplate(paper.breakupTemplate).length > 0,
                          breakupBase: {},
                        }
                        const topicTotal = topicObtainedSum(input.topics)
                        const score = parseScore(input.marksObtained)
                        const scoreTooHigh = score !== null && score > paper.maxMarks
                        const isExpanded = expandedPaperId === paper.paperId
                        const templateCount = normalizeTemplate(paper.breakupTemplate).length

                        return (
                          <section
                            key={paper.paperId}
                            className={`overflow-hidden rounded-xl border transition-colors ${
                              input.isAbsent
                                ? "border-rose-200/80 bg-rose-50/30 dark:border-rose-900/60 dark:bg-rose-950/10"
                                : "border-border/70 bg-gradient-to-br from-white to-slate-50/60 dark:from-card dark:to-slate-950/20"
                            }`}
                          >
                            <div
                              className={`flex flex-col gap-2.5 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between ${
                                isExpanded ? "border-b border-border/60" : ""
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedPaperId((current) =>
                                    current === paper.paperId ? null : paper.paperId,
                                  )
                                }
                                className="group/subject flex w-full min-w-0 items-center gap-2.5 rounded-lg text-left sm:min-w-[14rem] sm:flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                aria-expanded={isExpanded}
                              >
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary/15 to-violet-500/10 text-primary ring-1 ring-primary/15 transition-transform group-hover/subject:scale-105">
                                  <BookOpen className="h-4 w-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <h3 className="truncate text-sm font-semibold">
                                    {paper.subjectName}
                                  </h3>
                                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                    Max {paper.maxMarks} · Pass {paper.passMarks}
                                    {templateCount > 0
                                      ? ` · ${templateCount} topic shares`
                                      : " · total only"}
                                  </p>
                                </div>
                              </button>

                              <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0 sm:justify-end">
                                {templateCount > 0 && (
                                  <Badge variant="outline" className="text-[10px] font-normal">
                                    From template
                                  </Badge>
                                )}
                                <Badge
                                  variant={scoreTooHigh ? "destructive" : "secondary"}
                                  className="text-[10px] font-medium"
                                >
                                  {input.isAbsent
                                    ? "No score"
                                    : `${input.marksObtained || "—"} / ${paper.maxMarks}`}
                                </Badge>
                                <Button
                                  type="button"
                                  variant={input.isAbsent ? "destructive" : "outline"}
                                  size="sm"
                                  onClick={() => handleAbsentToggle(paper.paperId)}
                                  className="h-7 min-w-[72px] px-2 text-xs"
                                >
                                  {input.isAbsent ? (
                                    <>
                                      <X className="mr-1 h-3 w-3" /> Absent
                                    </>
                                  ) : (
                                    <>
                                      <Check className="mr-1 h-3 w-3" /> Present
                                    </>
                                  )}
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={() =>
                                    setExpandedPaperId((current) =>
                                      current === paper.paperId ? null : paper.paperId,
                                    )
                                  }
                                  className="h-7 w-7 text-muted-foreground"
                                  aria-label={`${isExpanded ? "Collapse" : "Expand"} ${paper.subjectName}`}
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="h-4 w-4" />
                                  ) : (
                                    <ChevronRight className="h-4 w-4" />
                                  )}
                                </Button>
                              </div>
                            </div>

                            {isExpanded &&
                              (input.isAbsent ? (
                                <div className="flex items-center gap-2 px-3.5 py-3 text-xs text-muted-foreground">
                                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
                                  This student is marked absent. Marks are not required for this
                                  subject.
                                </div>
                              ) : (
                                <div className="p-2.5">
                                  <div className="min-w-0 rounded-lg border border-border/60 bg-background/70 p-2.5">
                                    {input.hasTemplate ? (
                                      <>
                                        <div className="mb-2 flex items-start gap-2 rounded-md border border-sky-200/80 bg-sky-50/80 px-2.5 py-2 text-[11px] text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-100">
                                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                          <span>
                                            Topic rows were loaded from this paper’s mark shares.
                                            Enter obtained only — max is locked. Official total
                                            is the sum of obtained marks.
                                          </span>
                                        </div>

                                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                          <h4 className="text-xs font-semibold">Topic marks</h4>
                                          <div className="flex h-8 items-center overflow-hidden rounded-md border border-border/60 bg-muted/30">
                                            <span className="px-2 text-[10px] font-medium text-muted-foreground">
                                              Total
                                            </span>
                                            <span className="min-w-[48px] px-1.5 text-center text-xs font-semibold">
                                              {input.marksObtained || "—"}
                                            </span>
                                            <span className="border-l border-border/60 px-2 text-[10px] text-muted-foreground">
                                              / {paper.maxMarks}
                                            </span>
                                          </div>
                                        </div>

                                        <div className="space-y-1">
                                          <div className="grid grid-cols-[minmax(0,1fr)_72px_48px] gap-1.5 px-0.5 text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
                                            <span>Topic</span>
                                            <span className="text-center">Obtained</span>
                                            <span className="text-center">Max</span>
                                          </div>
                                          {input.topics.map((topic) => {
                                            const obtained = parseScore(topic.marks)
                                            const exceeds =
                                              obtained !== null && obtained > topic.maxMarks
                                            return (
                                              <div
                                                key={topic.key}
                                                className="grid grid-cols-[minmax(0,1fr)_72px_48px] items-center gap-1.5"
                                              >
                                                <div className="min-w-0">
                                                  {topic.unitTitle && (
                                                    <div className="mb-0.5 truncate text-[10px] font-medium text-sky-700 dark:text-sky-300">
                                                      {topic.unitTitle}
                                                    </div>
                                                  )}
                                                  {!topic.unitTitle && topic.source === "other" && (
                                                    <Badge
                                                      variant="outline"
                                                      className="mb-0.5 px-1 py-0 text-[9px] font-normal"
                                                    >
                                                      Other
                                                    </Badge>
                                                  )}
                                                  <div className="truncate text-xs font-medium">
                                                    {topic.title}
                                                  </div>
                                                </div>
                                                <Input
                                                  type="number"
                                                  min={0}
                                                  max={topic.maxMarks}
                                                  step="any"
                                                  value={topic.marks}
                                                  onChange={(e) =>
                                                    updateTopicMarks(
                                                      paper.paperId,
                                                      topic.key,
                                                      e.target.value,
                                                    )
                                                  }
                                                  placeholder="—"
                                                  aria-label={`Marks for ${topic.title}`}
                                                  className={`h-8 text-center text-xs font-semibold ${
                                                    exceeds
                                                      ? "border-destructive/60 text-destructive"
                                                      : ""
                                                  }`}
                                                />
                                                <span className="text-center text-xs font-semibold text-muted-foreground">
                                                  {topic.maxMarks}
                                                </span>
                                              </div>
                                            )
                                          })}
                                        </div>
                                        <p className="mt-2 text-[9px] text-muted-foreground">
                                          Structure is fixed by the exam paper. To change topics or
                                          max shares, edit the paper’s topic shares in exam setup.
                                          {topicTotal > 0
                                            ? ` Running total: ${topicTotal}/${paper.maxMarks}.`
                                            : ""}
                                        </p>
                                      </>
                                    ) : (
                                      <>
                                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                          <div>
                                            <h4 className="text-xs font-semibold">
                                              Official marks
                                            </h4>
                                            <p className="mt-0.5 text-[10px] text-muted-foreground">
                                              No topic shares on this paper — enter total only.
                                              Configure topic shares on the exam paper to break
                                              down by chapter/topic.
                                            </p>
                                          </div>
                                          <div className="flex h-8 items-center overflow-hidden rounded-md border border-primary/20 bg-primary/[0.035]">
                                            <Input
                                              type="number"
                                              min={0}
                                              max={paper.maxMarks}
                                              step="any"
                                              value={input.marksObtained}
                                              onChange={(e) =>
                                                handleMarksChange(paper.paperId, e.target.value)
                                              }
                                              className={`h-8 w-[62px] rounded-none border-0 bg-transparent px-1.5 text-center text-xs font-semibold shadow-none focus-visible:ring-0 ${
                                                scoreTooHigh ? "text-destructive" : ""
                                              }`}
                                              placeholder="—"
                                            />
                                            <span className="border-l border-border/60 px-2 text-[10px] text-muted-foreground">
                                              / {paper.maxMarks}
                                            </span>
                                          </div>
                                        </div>
                                        {scoreTooHigh && (
                                          <p className="text-[9px] text-destructive">
                                            Marks cannot exceed {paper.maxMarks}.
                                          </p>
                                        )}
                                      </>
                                    )}
                                  </div>
                                </div>
                              ))}
                          </section>
                        )
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          ) : (
            <div className="py-12 text-center text-muted-foreground">
              <FileText className="mx-auto mb-3 h-12 w-12 opacity-50" />
              <p>No marks grid data available for this schedule</p>
            </div>
          )}
        </>
      )}
    </motion.div>
  )
}
