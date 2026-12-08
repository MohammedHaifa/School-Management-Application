"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import {
  Award,
  FileSpreadsheet,
  FileText,
  Medal,
  Percent,
  Search,
  Trophy,
  Users,
  XCircle,
} from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useExamSchedules, useScheduleResults } from "@/hooks/use-exams"
import { DownloadPdfButton } from "@/components/print/download-pdf-button"
import { printDocumentsApi } from "@/lib/api/print-documents"
import type { ExamSchedule, ResultStudentEntry } from "@/lib/api/exams"
import { cn } from "@/lib/utils"

/** Prefix for section-level custom schedules that have no parent examId (e.g. Slip Test). */
const CUSTOM_EXAM_PREFIX = "custom:"

type ExamOption = {
  value: string
  label: string
  kind: "exam" | "custom"
  scheduleId?: string
}

type PaperMark = {
  marksObtained?: number | null
  isAbsent: boolean
  passMarks: number
  maxMarks: number
}

function scheduleHasPapers(schedule: ExamSchedule): boolean {
  return (schedule.papers?.length || 0) > 0 || (schedule._count?.papers || 0) > 0
}

function isCustomExamValue(value: string): boolean {
  return value.startsWith(CUSTOM_EXAM_PREFIX)
}

function customScheduleIdFromValue(value: string): string {
  return value.slice(CUSTOM_EXAM_PREFIX.length)
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function gradeFromPercentage(percentage: number | null | undefined) {
  if (percentage == null) return null
  if (percentage >= 90) return "A+"
  if (percentage >= 80) return "A"
  if (percentage >= 70) return "B+"
  if (percentage >= 60) return "B"
  if (percentage >= 50) return "C"
  if (percentage >= 35) return "D"
  return "F"
}

const gradeChip: Record<string, string> = {
  "A+": "bg-emerald-600 text-white",
  A: "bg-emerald-500 text-white",
  "B+": "bg-sky-500 text-white",
  B: "bg-sky-400 text-white",
  C: "bg-amber-500 text-white",
  D: "bg-orange-500 text-white",
  F: "bg-rose-600 text-white",
}

export default function ResultsPage() {
  const [filterValues, setFilterValues] = useState<{
    courseId?: string
    gradeId?: string
    sectionId?: string
  }>({})
  const [selectedExamId, setSelectedExamId] = useState<string>("")
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>("")
  const [query, setQuery] = useState("")

  const selectedSectionId = filterValues.sectionId || ""

  const { data: schedules, isPending: schedulesPending } = useExamSchedules(
    selectedSectionId ? { sectionId: selectedSectionId } : undefined,
    { enabled: !!selectedSectionId },
  )
  const { data: resultsData, isLoading: resultsLoading } = useScheduleResults(
    selectedScheduleId || null,
  )

  const sectionSchedules = schedules || []
  const schedulesReady = Boolean(selectedSectionId && !schedulesPending)

  const examOptions = useMemo<ExamOption[]>(() => {
    if (!selectedSectionId) return []

    const options: ExamOption[] = []
    const seenExamIds = new Set<string>()

    for (const schedule of sectionSchedules) {
      if (!scheduleHasPapers(schedule)) continue

      if (schedule.examId) {
        if (seenExamIds.has(schedule.examId)) continue
        seenExamIds.add(schedule.examId)
        const examName = schedule.exam?.name || "Exam"
        const examType = schedule.exam?.examType
          ? ` (${schedule.exam.examType.replaceAll("_", " ")})`
          : ""
        options.push({
          value: schedule.examId,
          label: `${examName}${examType}`,
          kind: "exam",
        })
      } else {
        options.push({
          value: `${CUSTOM_EXAM_PREFIX}${schedule.id}`,
          label: `${schedule.name} (Custom)`,
          kind: "custom",
          scheduleId: schedule.id,
        })
      }
    }

    return options.sort((a, b) => a.label.localeCompare(b.label))
  }, [selectedSectionId, sectionSchedules])

  const schedulesWithPapers = useMemo(() => {
    return sectionSchedules.filter((schedule) => {
      if (!scheduleHasPapers(schedule)) return false
      if (!selectedExamId) return true

      if (isCustomExamValue(selectedExamId)) {
        return schedule.id === customScheduleIdFromValue(selectedExamId)
      }

      return schedule.examId === selectedExamId
    })
  }, [sectionSchedules, selectedExamId])

  const handleFilterChange = (values: {
    courseId?: string
    gradeId?: string
    sectionId?: string
  }) => {
    const sectionChanged = values.sectionId !== filterValues.sectionId

    setFilterValues(values)

    if (sectionChanged) {
      setQuery("")
      setSelectedScheduleId("")
      if (!values.sectionId) {
        setSelectedExamId("")
      }
    }
  }

  const handleExamChange = (value: string) => {
    setSelectedExamId(value)
    setQuery("")
    if (isCustomExamValue(value)) {
      setSelectedScheduleId(customScheduleIdFromValue(value))
    }
  }

  // Keep the same exam (or pick the first) and bind that section's schedule.
  useEffect(() => {
    if (!selectedSectionId) {
      setSelectedExamId("")
      setSelectedScheduleId("")
      return
    }
    if (!schedulesReady) return

    if (examOptions.length === 0) {
      setSelectedExamId("")
      setSelectedScheduleId("")
      return
    }

    const examStillValid = examOptions.some((option) => option.value === selectedExamId)
    const nextExamId = examStillValid ? selectedExamId : examOptions[0].value
    if (nextExamId !== selectedExamId) {
      setSelectedExamId(nextExamId)
    }

    const matchingSchedules = sectionSchedules.filter((schedule) => {
      if (!scheduleHasPapers(schedule)) return false
      if (isCustomExamValue(nextExamId)) {
        return schedule.id === customScheduleIdFromValue(nextExamId)
      }
      return schedule.examId === nextExamId
    })

    if (matchingSchedules.length === 0) {
      setSelectedScheduleId("")
      return
    }

    const scheduleStillValid = matchingSchedules.some((schedule) => schedule.id === selectedScheduleId)
    if (!scheduleStillValid) {
      setSelectedScheduleId(matchingSchedules[0].id)
    }
  }, [
    selectedSectionId,
    schedulesReady,
    examOptions,
    sectionSchedules,
    selectedExamId,
    selectedScheduleId,
  ])

  const rows = useMemo(() => {
    if (!resultsData?.results) return []
    return resultsData.results.map((result) => {
      const paperMarks: Record<string, PaperMark> = {}
      for (const paper of resultsData.papers) {
        const subjectMark = result.subjectMarks.find((s) => s.paperId === paper.paperId)
        paperMarks[paper.paperId] = {
          marksObtained: subjectMark?.marksObtained,
          isAbsent: subjectMark?.isAbsent ?? false,
          passMarks: paper.passMarks,
          maxMarks: paper.maxMarks,
        }
      }
      return { ...result, paperMarks }
    })
  }, [resultsData])

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(
      (row) =>
        row.studentName.toLowerCase().includes(q) ||
        String(row.rollNumber || "").toLowerCase().includes(q),
    )
  }, [rows, query])

  const handleExportCSV = () => {
    if (!resultsData?.results) return

    const headers = ["Rank", "Roll No", "Student Name"]
    for (const paper of resultsData.papers) {
      headers.push(`${paper.subjectName} (${paper.maxMarks})`)
    }
    headers.push("Total", "Percentage", "Grade", "Result")

    const csvRows = resultsData.results.map((result) => {
      const row = [String(result.rank), result.rollNumber, result.studentName]
      for (const paper of resultsData.papers) {
        const subjectMark = result.subjectMarks.find((sm) => sm.paperId === paper.paperId)
        row.push(
          subjectMark?.isAbsent ? "AB" : (subjectMark?.marksObtained?.toString() ?? "-"),
        )
      }
      row.push(
        String(result.totalMarks),
        result.percentage != null ? `${result.percentage.toFixed(2)}%` : "-",
        gradeFromPercentage(result.percentage) || "-",
        result.isPassed ? "Pass" : "Fail",
      )
      return row
    })

    const csvContent = [headers.join(","), ...csvRows.map((r) => r.join(","))].join("\n")
    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `results-${resultsData.schedule.name.replace(/\s+/g, "-")}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const passedCount = resultsData?.results.filter((r) => r.isPassed).length ?? 0
  const failedCount = resultsData?.results.filter((r) => !r.isPassed).length ?? 0
  const totalStudents = resultsData?.results.length ?? 0
  const passRatio = totalStudents > 0 ? (passedCount / totalStudents) * 100 : 0
  const classAverage = useMemo(() => {
    if (!resultsData?.results.length) return null
    const scored = resultsData.results.filter((r) => r.percentage != null && r.totalMaxMarks > 0)
    if (!scored.length) return null
    return scored.reduce((sum, r) => sum + Number(r.percentage), 0) / scored.length
  }, [resultsData])

  const subjectAverages = useMemo(() => {
    if (!resultsData) return []
    return resultsData.papers.map((paper) => {
      const values = resultsData.results
        .map((r) => r.subjectMarks.find((s) => s.paperId === paper.paperId))
        .filter((m): m is ResultStudentEntry["subjectMarks"][number] =>
          Boolean(m && !m.isAbsent && m.marksObtained != null),
        )
      const avg =
        values.length > 0
          ? values.reduce((sum, m) => sum + Number(m.marksObtained), 0) / values.length
          : null
      return { name: paper.subjectName, avg, max: paper.maxMarks }
    })
  }, [resultsData])

  const toppers = useMemo(() => {
    return (resultsData?.results || [])
      .filter((r) => r.totalMaxMarks > 0)
      .slice(0, 3)
  }, [resultsData])

  const hasFilters = Boolean(
    filterValues.courseId || filterValues.gradeId || filterValues.sectionId,
  )
  const hasResults = Boolean(resultsData && rows.length > 0)

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-5"
    >
      <Breadcrumbs items={[{ label: "Exams", href: "/exams" }, { label: "Results" }]} />
      <PageHeader
        title="Results"
        description="Section-wise ranks, subject marks, and pass summary for a published schedule"
      >
        {hasResults && selectedScheduleId ? (
          <div className="flex flex-wrap gap-2">
            <DownloadPdfButton
              onDownload={() => printDocumentsApi.reportCard(selectedScheduleId)}
              label="Report cards"
            />
            <Button variant="outline" size="sm" onClick={handleExportCSV}>
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              Export CSV
            </Button>
          </div>
        ) : null}
      </PageHeader>

      <Card className="gap-0 overflow-hidden border-amber-200/80 py-0 shadow-sm dark:border-amber-900/50">
        <div className="h-0.5 bg-gradient-to-r from-amber-500 via-orange-500 to-violet-500" />
        <div className="border-b border-amber-100/80 bg-gradient-to-r from-amber-50/80 via-white to-violet-50/50 px-5 py-4 dark:border-amber-900/40 dark:from-amber-950/30 dark:via-card dark:to-violet-950/20">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 text-amber-700 ring-1 ring-amber-200/80 dark:from-amber-950/70 dark:to-orange-950/60 dark:text-amber-300">
              <Trophy className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                Choose a class and exam
              </p>
              <p className="text-xs text-amber-800/75 dark:text-amber-300/75">
                Course, grade, and section, then the exam schedule to load ranks.
              </p>
            </div>
          </div>
        </div>
        <CardContent className="space-y-4 px-5 py-4">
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5 text-xs">
                <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                Exam
              </Label>
              <Select
                value={selectedExamId || undefined}
                onValueChange={handleExamChange}
                disabled={!selectedSectionId}
              >
                <SelectTrigger className="w-full bg-background">
                  <SelectValue
                    placeholder={selectedSectionId ? "Select exam" : "Select section first"}
                  />
                </SelectTrigger>
                <SelectContent>
                  {examOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                  {selectedSectionId && examOptions.length === 0 && (
                    <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                      No exams with papers for this section
                    </div>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5 text-xs">
                <Medal className="h-3.5 w-3.5 text-muted-foreground" />
                Schedule
              </Label>
              <Select
                value={selectedScheduleId || undefined}
                onValueChange={(value) => {
                  setSelectedScheduleId(value)
                  setQuery("")
                }}
                disabled={!selectedExamId}
              >
                <SelectTrigger className="w-full bg-background">
                  <SelectValue
                    placeholder={selectedExamId ? "Select schedule" : "Select exam first"}
                  />
                </SelectTrigger>
                <SelectContent>
                  {schedulesWithPapers.map((schedule) => (
                    <SelectItem key={schedule.id} value={schedule.id}>
                      {schedule.name} · {new Date(schedule.endDate).toLocaleDateString()}
                    </SelectItem>
                  ))}
                  {schedulesWithPapers.length === 0 && selectedExamId && (
                    <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                      No schedules with papers found
                    </div>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          {hasFilters ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8"
                onClick={() => {
                  setFilterValues({})
                  setSelectedExamId("")
                  setSelectedScheduleId("")
                  setQuery("")
                }}
              >
                Reset filters
              </Button>
              {resultsData ? (
                <p className="text-xs text-muted-foreground">
                  {resultsData.schedule.name}
                  {resultsData.schedule.sectionName
                    ? ` · ${resultsData.schedule.sectionName}`
                    : ""}
                </p>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {selectedSectionId &&
      (schedulesPending ||
        resultsLoading ||
        (examOptions.length > 0 && !selectedScheduleId)) ? (
        <ResultsSkeleton />
      ) : !selectedScheduleId ? (
        <EmptyCard
          title="Select a schedule to view results"
          description="Pick the class, exam, and schedule above. Rankings and subject marks will appear here."
        />
      ) : !hasResults ? (
        <EmptyCard
          title="No results available"
          description="No result data for this schedule yet. Marks may still be pending entry."
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <InsightCard
              label="Students"
              value={String(totalStudents)}
              hint="On this schedule"
              icon={Users}
              tone="slate"
            />
            <InsightCard
              label="Passed"
              value={String(passedCount)}
              hint={`${passRatio.toFixed(0)}% of the class`}
              icon={Award}
              tone="emerald"
            />
            <InsightCard
              label="Failed"
              value={String(failedCount)}
              hint="Below pass in any paper"
              icon={XCircle}
              tone="rose"
            />
            <InsightCard
              label="Class average"
              value={classAverage != null ? `${classAverage.toFixed(1)}%` : "—"}
              hint="Across entered totals"
              icon={Percent}
              tone="amber"
            />
          </div>

          <Card className="overflow-hidden border-border/70 py-0 shadow-sm">
            <CardContent className="space-y-3 px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-medium text-muted-foreground">Pass rate</p>
                <p className="text-xs font-semibold tabular-nums text-foreground">
                  {passRatio.toFixed(1)}%
                </p>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-rose-100 dark:bg-rose-950/40">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-[width]"
                  style={{ width: `${Math.min(100, passRatio)}%` }}
                />
              </div>
              {subjectAverages.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {subjectAverages.map((subject) => (
                    <span
                      key={subject.name}
                      className="rounded-full border border-border/70 bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground"
                    >
                      {subject.name}{" "}
                      <span className="font-medium tabular-nums text-foreground">
                        {subject.avg != null ? subject.avg.toFixed(1) : "—"}
                      </span>
                      <span className="text-muted-foreground">/{subject.max}</span>
                    </span>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>

          {toppers.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-3">
              {toppers.map((student, index) => (
                <TopperCard key={student.enrollmentId} student={student} place={index + 1} />
              ))}
            </div>
          ) : null}

          <Card className="overflow-hidden border-amber-200/70 py-0 shadow-sm dark:border-amber-900/50">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 bg-gradient-to-r from-amber-50 via-white to-orange-50 px-4 py-3 dark:border-amber-900/50 dark:from-amber-950/30 dark:via-card dark:to-orange-950/20">
              <div className="flex items-center gap-2">
                <Medal className="h-4 w-4 text-amber-700 dark:text-amber-300" />
                <div>
                  <p className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                    {resultsData?.schedule.name}
                  </p>
                  <p className="text-xs text-amber-800/75 dark:text-amber-300/75">
                    {resultsData?.schedule.sectionName
                      ? `${resultsData.schedule.sectionName} · `
                      : ""}
                    {filteredRows.length} of {totalStudents} students
                  </p>
                </div>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search name or roll no"
                  className="h-8 bg-background pl-8"
                />
              </div>
            </div>

            {filteredRows.length === 0 ? (
              <p className="px-4 py-12 text-center text-sm text-muted-foreground">
                No students match “{query}”.
              </p>
            ) : (
              <>
              <div className="divide-y divide-border/70 md:hidden">
                {filteredRows.map((row) => {
                  const grade = gradeFromPercentage(row.percentage)
                  return (
                    <div
                      key={row.enrollmentId}
                      className={cn(
                        "space-y-3 p-3",
                        !row.isPassed && "bg-rose-50/40 dark:bg-rose-950/15",
                        row.rank === 1 && row.isPassed && "bg-amber-50/50 dark:bg-amber-950/20",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={cn(
                              "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                              row.rank === 1
                                ? "bg-amber-500 text-white"
                                : row.rank === 2
                                  ? "bg-slate-400 text-white"
                                  : row.rank === 3
                                    ? "bg-orange-700 text-white"
                                    : "bg-muted text-muted-foreground",
                            )}
                          >
                            {initials(row.studentName)}
                          </span>
                          <div className="min-w-0">
                            <Link
                              href={`/student-dashboard/${row.enrollmentId}?from=staff`}
                              className="block truncate text-sm font-medium text-foreground hover:underline"
                            >
                              {row.studentName}
                            </Link>
                            <p className="text-[11px] text-muted-foreground">
                              Roll {row.rollNumber || "—"}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <RankBadge rank={row.rank} />
                          {row.isPassed ? (
                            <Badge className="border-transparent bg-emerald-100 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-200">
                              Pass
                            </Badge>
                          ) : (
                            <Badge className="border-transparent bg-rose-100 text-rose-800 hover:bg-rose-100 dark:bg-rose-950 dark:text-rose-200">
                              Fail
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm">
                          <span className="font-semibold tabular-nums">{row.totalMarks}</span>
                          <span className="text-xs text-muted-foreground">/{row.totalMaxMarks}</span>
                        </p>
                        <div className="flex items-center gap-2">
                          <PercentageCell value={row.percentage} />
                          {grade ? (
                            <span
                              className={cn(
                                "inline-flex min-w-8 justify-center rounded-md px-1.5 py-0.5 text-[11px] font-bold",
                                gradeChip[grade] || "bg-muted text-muted-foreground",
                              )}
                            >
                              {grade}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      {resultsData?.papers.length ? (
                        <div className="grid grid-cols-2 gap-1.5">
                          {resultsData.papers.map((paper) => (
                            <div
                              key={paper.paperId}
                              className="flex items-center justify-between gap-2 rounded-md bg-muted/50 px-2 py-1"
                            >
                              <span className="truncate text-[11px] text-muted-foreground">
                                {paper.subjectName}
                              </span>
                              <ScoreChip mark={row.paperMarks[paper.paperId]} />
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </div>
              <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="border-amber-100 hover:bg-transparent dark:border-amber-900/40">
                    <TableHead className="sticky left-0 z-10 bg-amber-50/90 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                      Rank
                    </TableHead>
                    <TableHead className="bg-amber-50/90 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                      Student
                    </TableHead>
                    {resultsData?.papers.map((paper) => (
                      <TableHead
                        key={paper.paperId}
                        className="bg-amber-50/90 text-right text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
                      >
                        <span className="block">{paper.subjectName}</span>
                        <span className="text-[10px] font-normal text-amber-700/70 dark:text-amber-300/70">
                          /{paper.maxMarks}
                        </span>
                      </TableHead>
                    ))}
                    <TableHead className="bg-amber-50/90 text-right text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                      Total
                    </TableHead>
                    <TableHead className="bg-amber-50/90 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                      %
                    </TableHead>
                    <TableHead className="bg-amber-50/90 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                      Grade
                    </TableHead>
                    <TableHead className="bg-amber-50/90 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                      Result
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRows.map((row) => {
                    const grade = gradeFromPercentage(row.percentage)
                    return (
                      <TableRow
                        key={row.enrollmentId}
                        className={cn(
                          "border-border/60",
                          !row.isPassed && "bg-rose-50/40 dark:bg-rose-950/15",
                          row.rank === 1 && row.isPassed && "bg-amber-50/50 dark:bg-amber-950/20",
                        )}
                      >
                        <TableCell className="sticky left-0 z-10 bg-inherit">
                          <RankBadge rank={row.rank} />
                        </TableCell>
                        <TableCell>
                          <div className="flex min-w-[180px] items-center gap-2.5">
                            <span
                              className={cn(
                                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                                row.rank === 1
                                  ? "bg-amber-500 text-white"
                                  : row.rank === 2
                                    ? "bg-slate-400 text-white"
                                    : row.rank === 3
                                      ? "bg-orange-700 text-white"
                                      : "bg-muted text-muted-foreground",
                              )}
                            >
                              {initials(row.studentName)}
                            </span>
                            <div className="min-w-0">
                              <Link
                                href={`/student-dashboard/${row.enrollmentId}?from=staff`}
                                className="block truncate text-sm font-medium text-foreground hover:underline"
                              >
                                {row.studentName}
                              </Link>
                              <p className="text-[11px] text-muted-foreground">
                                Roll {row.rollNumber || "—"}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        {resultsData?.papers.map((paper) => (
                          <TableCell key={paper.paperId} className="text-right">
                            <ScoreChip mark={row.paperMarks[paper.paperId]} />
                          </TableCell>
                        ))}
                        <TableCell className="text-right">
                          <span className="font-semibold tabular-nums text-foreground">
                            {row.totalMarks}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            /{row.totalMaxMarks}
                          </span>
                        </TableCell>
                        <TableCell>
                          <PercentageCell value={row.percentage} />
                        </TableCell>
                        <TableCell>
                          {grade ? (
                            <span
                              className={cn(
                                "inline-flex min-w-8 justify-center rounded-md px-1.5 py-0.5 text-[11px] font-bold",
                                gradeChip[grade] || "bg-muted text-muted-foreground",
                              )}
                            >
                              {grade}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {row.isPassed ? (
                            <Badge className="border-transparent bg-emerald-100 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-200">
                              Pass
                            </Badge>
                          ) : (
                            <Badge className="border-transparent bg-rose-100 text-rose-800 hover:bg-rose-100 dark:bg-rose-950 dark:text-rose-200">
                              Fail
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
              </div>
              </>
            )}
          </Card>
        </div>
      )}
    </motion.div>
  )
}

function InsightCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string
  value: string
  hint: string
  icon: typeof Users
  tone: "slate" | "emerald" | "rose" | "amber"
}) {
  const tones = {
    slate:
      "from-slate-50 to-white text-slate-800 dark:from-slate-950/40 dark:text-slate-100",
    emerald:
      "from-emerald-50 to-white text-emerald-800 dark:from-emerald-950/40 dark:text-emerald-100",
    rose: "from-rose-50 to-white text-rose-800 dark:from-rose-950/40 dark:text-rose-100",
    amber:
      "from-amber-50 to-white text-amber-800 dark:from-amber-950/40 dark:text-amber-100",
  }
  const iconTone = {
    slate: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-200",
    emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-200",
    rose: "bg-rose-100 text-rose-700 dark:bg-rose-900 dark:text-rose-200",
    amber: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-200",
  }

  return (
    <Card className={cn("border-border/60 bg-gradient-to-br py-0 shadow-sm", tones[tone])}>
      <CardContent className="flex items-start justify-between gap-3 px-4 py-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wide opacity-75">{label}</p>
          <p className="mt-0.5 text-2xl font-semibold tabular-nums">{value}</p>
          <p className="mt-0.5 text-[11px] opacity-70">{hint}</p>
        </div>
        <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", iconTone[tone])}>
          <Icon className="h-4 w-4" />
        </span>
      </CardContent>
    </Card>
  )
}

function TopperCard({ student, place }: { student: ResultStudentEntry; place: number }) {
  const medal =
    place === 1
      ? "from-amber-400 to-orange-500"
      : place === 2
        ? "from-slate-300 to-slate-500"
        : "from-orange-600 to-amber-800"
  const placeLabel = place === 1 ? "1st" : place === 2 ? "2nd" : "3rd"

  return (
    <Card className="overflow-hidden border-border/70 py-0 shadow-sm">
      <div className={cn("h-1 bg-gradient-to-r", medal)} />
      <CardContent className="flex items-center gap-3 px-4 py-3">
        <span
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br text-sm font-bold text-white shadow-sm",
            medal,
          )}
        >
          {placeLabel}
        </span>
        <div className="min-w-0">
          <Link
            href={`/student-dashboard/${student.enrollmentId}?from=staff`}
            className="block truncate text-sm font-semibold hover:underline"
          >
            {student.studentName}
          </Link>
          <p className="text-[11px] text-muted-foreground">
            Roll {student.rollNumber || "—"} · {student.totalMarks}/{student.totalMaxMarks}
            {student.percentage != null ? ` · ${student.percentage.toFixed(1)}%` : ""}
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <Badge className="border-transparent bg-amber-500 text-white hover:bg-amber-500">1st</Badge>
    )
  }
  if (rank === 2) {
    return (
      <Badge className="border-transparent bg-slate-400 text-white hover:bg-slate-400">2nd</Badge>
    )
  }
  if (rank === 3) {
    return (
      <Badge className="border-transparent bg-orange-700 text-white hover:bg-orange-700">
        3rd
      </Badge>
    )
  }
  return <span className="text-sm tabular-nums text-muted-foreground">#{rank}</span>
}

function ScoreChip({ mark }: { mark?: PaperMark }) {
  if (!mark) return <span className="text-muted-foreground">—</span>
  if (mark.isAbsent) {
    return (
      <span className="inline-flex rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-950 dark:text-rose-200">
        AB
      </span>
    )
  }
  if (mark.marksObtained == null) {
    return <span className="text-muted-foreground">—</span>
  }
  const passed = mark.marksObtained >= mark.passMarks
  return (
    <span
      className={cn(
        "inline-flex min-w-8 justify-center rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums",
        passed
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200"
          : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-200",
      )}
    >
      {mark.marksObtained}
    </span>
  )
}

function PercentageCell({ value }: { value: number | null | undefined }) {
  if (value == null) return <span className="text-muted-foreground">—</span>
  return (
    <div className="min-w-[72px]">
      <p
        className={cn(
          "text-xs font-semibold tabular-nums",
          value >= 35 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300",
        )}
      >
        {value.toFixed(1)}%
      </p>
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            "h-full rounded-full",
            value >= 35 ? "bg-emerald-500" : "bg-rose-500",
          )}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
    </div>
  )
}

function EmptyCard({ title, description }: { title: string; description: string }) {
  return (
    <Card className="border-dashed border-amber-200/80 py-0 shadow-none dark:border-amber-900/40">
      <CardContent className="flex flex-col items-center px-6 py-12 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900">
          <Trophy className="h-5 w-5" />
        </span>
        <p className="mt-3 text-sm font-semibold">{title}</p>
        <p className="mt-1 max-w-md text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  )
}

function ResultsSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-[88px] rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-20 rounded-xl" />
      <Skeleton className="h-72 rounded-xl" />
    </div>
  )
}
