"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "@/components/ui/sonner"
import { useAcademicYears } from "@/hooks/use-academic-years"
import { useExams, useImportExamResults } from "@/hooks/use-exams"
import { useExactPermission, usePermission, usePermissionsLoaded } from "@/hooks/use-permission"
import type { ResultImportResult, ResultImportSample } from "@/lib/api/result-import"
import { RESULT_IMPORT_TEMPLATE } from "@/lib/exams/result-import-format.js"

const MAX_BYTES = 5 * 1024 * 1024
const FILE_TYPES = [".xlsx", ".xls", ".csv"]
const PERMISSION_MESSAGE = "Importing results needs permission to create exams, create schedules, and enter marks."

const EXAM_TYPES = [
  { value: "weekly", label: "Weekly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "half_yearly", label: "Half-Yearly" },
  { value: "annually", label: "Annually" },
] as const

const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  published: "Published",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled",
  locked: "Locked",
  archived: "Archived",
}

type YearRow = { id: string; name: string; status: string; startDate?: string; endDate?: string }

type ReadInput = {
  file: File | null
  yearId: string
  yearReady: boolean
  examName: string
  examType: string
  examDate: string
  examsLoading: boolean
}

function kolkataDay(value?: string | null) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date)
  const year = parts.find((part) => part.type === "year")?.value
  const month = parts.find((part) => part.type === "month")?.value
  const day = parts.find((part) => part.type === "day")?.value
  if (!year || !month || !day) return ""
  return `${year}-${month}-${day}`
}

function displayDay(value?: string | null) {
  const day = /^\d{4}-\d{2}-\d{2}/.test(value || "") ? value!.slice(0, 10) : kolkataDay(value)
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!match) return ""
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
}

function examTypeLabel(value?: string | null) {
  return EXAM_TYPES.find((item) => item.value === value)?.label || value || ""
}

function downloadTemplate() {
  const blob = new Blob([RESULT_IMPORT_TEMPLATE], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = "result-import-template.csv"
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function nothingToWrite(preview: ResultImportResult | null) {
  if (!preview) return true
  const summary = preview.summary
  return summary.ready === 0
    && summary.updates === 0
    && !summary.creating
    && summary.papersToCreate === 0
    && summary.schedulesToCreate === 0
}

export function ImportResults() {
  const router = useRouter()
  const permissionsLoaded = usePermissionsLoaded()
  const canWriteExams = usePermission("exams:write")
  const canEnterMarks = useExactPermission("marks:entry")
  const canWriteSchedules = usePermission("exam-schedules:write")
  const canImport = canWriteExams && canEnterMarks && canWriteSchedules
  const { data: academicYearsData, isLoading: yearsLoading } = useAcademicYears()
  const years = ((academicYearsData as { data?: { rows?: YearRow[] } })?.data?.rows || []) as YearRow[]

  const [academicYearId, setAcademicYearId] = useState("")
  const [examName, setExamName] = useState("")
  const [examType, setExamType] = useState("")
  const [examDate, setExamDate] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [preview, setPreview] = useState<ResultImportResult | null>(null)
  const [committed, setCommitted] = useState<ResultImportResult | null>(null)
  const [reading, setReading] = useState(false)
  const requestId = useRef(0)
  const pendingRead = useRef(false)
  const nameTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const importer = useImportExamResults()

  const activeYear = years.find((year) => year.status === "active") || null
  const yearId = years.some((year) => year.id === academicYearId) ? academicYearId : activeYear?.id || ""
  const year = years.find((item) => item.id === yearId) || null
  const yearReady = year?.status === "active"
  const yearStart = kolkataDay(year?.startDate)
  const yearEnd = kolkataDay(year?.endDate)

  const examsQuery = useExams(yearId ? { academicYearId: yearId } : undefined)
  const examsLoading = examsQuery.isLoading || examsQuery.isFetching
  const reusingPreview = Boolean(
    preview?.exam?.reusing && preview.exam.name.trim().toLowerCase() === examName.trim().toLowerCase(),
  )
  const showTypeAndDate = !reusingPreview

  const examsRef = useRef(examsQuery.data || [])
  examsRef.current = examsQuery.data || []
  const latest = useRef<ReadInput>({ file, yearId, yearReady, examName, examType, examDate, examsLoading })
  latest.current = { file, yearId, yearReady, examName, examType, examDate, examsLoading }

  useEffect(() => () => {
    if (nameTimer.current) clearTimeout(nameTimer.current)
  }, [])

  const readFile = async (next: ReadInput) => {
    if (!next.file || !next.yearId) return
    const id = ++requestId.current
    setPreview(null)
    setCommitted(null)
    setReading(true)
    try {
      const result = await importer.mutateAsync({
        file: next.file,
        academicYearId: next.yearId,
        examName: next.examName.trim(),
        examType: next.examType,
        examDate: next.examDate,
        preview: true,
      })
      if (requestId.current === id) setPreview(result)
    } catch {
      if (requestId.current === id) setPreview(null)
    } finally {
      if (requestId.current === id) setReading(false)
    }
  }

  const requestPreview = (overrides: Partial<ReadInput> = {}) => {
    if (nameTimer.current) {
      clearTimeout(nameTimer.current)
      nameTimer.current = null
    }
    const next = { ...latest.current, ...overrides }
    const name = next.examName.trim()
    const knownExam = !next.examsLoading && examsRef.current.some(
      (exam) => exam.academicYearId === next.yearId && exam.name.trim().toLowerCase() === name.toLowerCase(),
    )
    const ready = Boolean(next.file && next.yearReady && next.yearId && name)
    const choicesReady = knownExam || (Boolean(next.examType) && Boolean(next.examDate))
    if (!ready || next.examsLoading || !choicesReady) {
      requestId.current += 1
      setPreview(null)
      setReading(false)
      pendingRead.current = Boolean(ready && next.examsLoading)
      return
    }
    pendingRead.current = false
    void readFile(next)
  }

  useEffect(() => {
    if (committed || examsLoading || !pendingRead.current) return
    requestPreview()
    // Reads again after the exam list for this year finishes loading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examsLoading, yearId, committed])

  const handleFile = (nextFile: File | null) => {
    if (!nextFile) {
      requestId.current += 1
      pendingRead.current = false
      setFile(null)
      setPreview(null)
      setCommitted(null)
      setReading(false)
      return
    }
    const extension = `.${nextFile.name.split(".").pop()?.toLowerCase()}`
    if (!FILE_TYPES.includes(extension)) {
      toast.error("Please upload an Excel (.xlsx, .xls) or CSV (.csv) file.")
      return
    }
    if (nextFile.size > MAX_BYTES) {
      toast.error("File size must be 5 MB or smaller.")
      return
    }
    setFile(nextFile)
    setCommitted(null)
    if (!yearReady || !yearId) {
      requestId.current += 1
      setPreview(null)
      setReading(false)
      toast.error("Choose the active academic year before importing results.")
      return
    }
    requestPreview({ file: nextFile })
  }

  const handleYearChange = (nextYearId: string) => {
    setAcademicYearId(nextYearId)
    setCommitted(null)
    const nextYear = years.find((item) => item.id === nextYearId)
    requestPreview({
      yearId: nextYearId,
      yearReady: nextYear?.status === "active",
      examsLoading: true,
    })
  }

  const handleImport = async () => {
    if (!file || !yearId || !preview || nothingToWrite(preview) || !examName.trim()) return
    try {
      const result = await importer.mutateAsync({
        file,
        academicYearId: yearId,
        examName: examName.trim(),
        examType,
        examDate,
        preview: false,
      })
      setCommitted(result)
      setPreview(null)
    } catch {
      // The mutation reports the error.
    }
  }

  if (!permissionsLoaded || yearsLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!canImport) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => router.push("/exams")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Exams
        </Button>
        <p className="text-sm text-muted-foreground">{PERMISSION_MESSAGE}</p>
      </div>
    )
  }

  const confirming = importer.isPending && !reading

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <Breadcrumbs items={[{ label: "Exams", href: "/exams" }, { label: "Import results" }]} />
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push("/exams")} aria-label="Back to Exams">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Import results</h1>
          <p className="text-sm text-muted-foreground">
            Bring in subject marks from an exam this school already held. Students and section subjects for the active year need to be in EduX. Parents are not notified. Nothing is saved until you confirm.
          </p>
        </div>
      </div>

      <Card className="mx-auto max-w-3xl">
        <CardHeader>
          <CardTitle>Upload results</CardTitle>
          <CardDescription>
            One exam per file. Choose the exam name here. A new exam also needs a type and the day it was held.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {committed ? (
            <CommittedResult
              result={committed}
              onReset={() => {
                requestId.current += 1
                setFile(null)
                setCommitted(null)
                setPreview(null)
                setReading(false)
              }}
            />
          ) : (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="result-import-year">
                  Academic year
                </label>
                <Select value={yearId || undefined} onValueChange={handleYearChange} disabled={confirming}>
                  <SelectTrigger id="result-import-year">
                    <SelectValue placeholder="Select academic year" />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name} {item.status === "active" ? "(Active)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {year && year.status !== "active" ? (
                  <p className="text-sm text-amber-600">
                    {year.name} is not the active year. Choose the active academic year before importing results.
                  </p>
                ) : null}
                {!year ? (
                  <p className="text-sm text-amber-600">Create an active academic year before importing results.</p>
                ) : null}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="result-import-name">
                  Exam name
                </label>
                <Input
                  id="result-import-name"
                  value={examName}
                  disabled={confirming}
                  placeholder="Quarterly Exam"
                  onChange={(event) => {
                    const value = event.target.value
                    setExamName(value)
                    setCommitted(null)
                    if (preview?.exam?.reusing && preview.exam.name.trim().toLowerCase() !== value.trim().toLowerCase()) {
                      requestId.current += 1
                      setPreview(null)
                      setReading(false)
                    }
                    if (nameTimer.current) clearTimeout(nameTimer.current)
                    nameTimer.current = setTimeout(() => {
                      requestPreview({ examName: value })
                    }, 400)
                  }}
                />
              </div>

              {showTypeAndDate ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label className="text-sm font-medium" htmlFor="result-import-type">
                      Exam type
                    </label>
                    <Select
                      value={examType || undefined}
                      disabled={confirming}
                      onValueChange={(value) => {
                        setExamType(value)
                        setCommitted(null)
                        requestPreview({ examType: value })
                      }}
                    >
                      <SelectTrigger id="result-import-type">
                        <SelectValue placeholder="Select exam type" />
                      </SelectTrigger>
                      <SelectContent>
                        {EXAM_TYPES.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium" htmlFor="result-import-date">
                      Exam date
                    </label>
                    <Input
                      id="result-import-date"
                      type="date"
                      value={examDate}
                      min={yearStart || undefined}
                      max={yearEnd || undefined}
                      disabled={confirming}
                      onChange={(event) => {
                        const value = event.target.value
                        setExamDate(value)
                        setCommitted(null)
                        requestPreview({ examDate: value })
                      }}
                    />
                  </div>
                </div>
              ) : preview?.exam ? (
                <p className="text-sm text-muted-foreground">
                  {examTypeLabel(preview.exam.examType)} · {displayDay(preview.exam.startDate)}
                  {preview.exam.endDate && preview.exam.endDate !== preview.exam.startDate
                    ? ` to ${displayDay(preview.exam.endDate)}`
                    : ""}
                  {preview.exam.status ? ` · ${STATUS_LABELS[preview.exam.status] || preview.exam.status}` : ""}
                </p>
              ) : null}
              {showTypeAndDate && yearStart && yearEnd ? (
                <p className="text-xs text-muted-foreground">
                  This academic year runs from {displayDay(yearStart)} to {displayDay(yearEnd)}.
                </p>
              ) : null}

              <div className="text-center">
                <Upload className="mx-auto mb-3 h-12 w-12 text-primary" />
                <h2 className="text-xl font-semibold">Upload results file</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Upload an Excel or CSV file. Choosing a file reads it straight away.
                </p>
              </div>

              <div className="flex justify-center">
                <Button variant="outline" size="sm" onClick={downloadTemplate}>
                  <Download className="mr-2 h-4 w-4" />
                  Download Template CSV
                </Button>
              </div>
              <p className="text-center text-xs text-muted-foreground">
                Identify the student with admission_number, or with grade, section, and roll_number. Add marks, or mark absent and leave marks empty. A new paper needs max marks and pass marks. Put yes in overwrite only when a stored mark should be replaced.
              </p>

              <div
                className={`relative rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
                  dragOver
                    ? "border-primary bg-primary/5"
                    : "border-muted-foreground/25 hover:border-muted-foreground/50"
                } ${file ? "bg-muted/30" : ""}`}
                onDragOver={(event) => {
                  event.preventDefault()
                  setDragOver(true)
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(event) => {
                  event.preventDefault()
                  setDragOver(false)
                  if (confirming) return
                  handleFile(event.dataTransfer.files[0] || null)
                }}
              >
                {file ? (
                  <div className="space-y-2">
                    <FileSpreadsheet className="mx-auto h-10 w-10 text-primary" />
                    <p className="text-sm font-medium">{file.name}</p>
                    <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
                    {reading ? (
                      <p className="inline-flex items-center justify-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Reading the results…
                      </p>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleFile(null)}
                      className="text-muted-foreground"
                      disabled={confirming}
                    >
                      <X className="mr-1 h-3 w-3" />
                      Remove
                    </Button>
                  </div>
                ) : (
                  <label className="block cursor-pointer space-y-2">
                    <FileSpreadsheet className="mx-auto h-10 w-10 text-muted-foreground/50" />
                    <p className="text-sm text-muted-foreground">
                      Drag & drop your file here, or <span className="text-primary hover:underline">browse</span>
                    </p>
                    <p className="text-xs text-muted-foreground/60">Supports .xlsx, .xls, .csv (max 5 MB)</p>
                    <input
                      type="file"
                      className="hidden"
                      accept=".xlsx,.xls,.csv"
                      onChange={(event) => {
                        handleFile(event.target.files?.[0] || null)
                        event.target.value = ""
                      }}
                    />
                  </label>
                )}
              </div>

              {preview ? <PreviewResult result={preview} /> : null}

              <div className="flex justify-between">
                <Button variant="outline" onClick={() => router.push("/exams")} disabled={confirming}>
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back
                </Button>
                <Button
                  onClick={handleImport}
                  disabled={!file || !yearReady || !examName.trim() || reading || confirming || nothingToWrite(preview)}
                >
                  {confirming ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Importing...
                    </>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" />
                      Import results
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}

function PreviewResult({ result }: { result: ResultImportResult }) {
  const { summary, exam } = result
  const shown = result.sample.slice(0, 8)
  const extraRows = Math.max(0, summary.ready + summary.updates - shown.length)
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card className="text-center">
          <CardHeader className="pb-2">
            <CardTitle className="text-2xl">{summary.ready}</CardTitle>
            <CardDescription>Ready</CardDescription>
          </CardHeader>
        </Card>
        <Card className="text-center">
          <CardHeader className="pb-2">
            <CardTitle className="text-2xl">{summary.updates}</CardTitle>
            <CardDescription>Replacing</CardDescription>
          </CardHeader>
        </Card>
        <Card className="text-center">
          <CardHeader className="pb-2">
            <CardTitle className="text-2xl text-emerald-600">{summary.unchanged}</CardTitle>
            <CardDescription>Unchanged</CardDescription>
          </CardHeader>
        </Card>
        <Card className="text-center">
          <CardHeader className="pb-2">
            <CardTitle className="text-2xl text-destructive">{summary.skipped}</CardTitle>
            <CardDescription>Skipped</CardDescription>
          </CardHeader>
        </Card>
      </div>

      {exam?.creating ? (
        <p className="text-sm">
          This adds the exam {exam.name} on {displayDay(exam.startDate)} as a completed exam, plus {summary.schedulesToCreate} section schedule{summary.schedulesToCreate === 1 ? "" : "s"} and {summary.papersToCreate} paper{summary.papersToCreate === 1 ? "" : "s"}, and saves {summary.ready} mark{summary.ready === 1 ? "" : "s"}.
        </p>
      ) : null}
      {exam?.reusing ? (
        <p className="text-sm">
          {exam.name} is already in EduX. Marks will be added to it. The type, dates, and status stay as they are.
        </p>
      ) : null}
      {exam?.status === "draft" ? (
        <p className="text-sm text-amber-700">
          This exam is still a draft. Parents see these marks once the exam is completed.
        </p>
      ) : null}
      {summary.papersToCreate > 0 ? (
        <p className="text-sm text-muted-foreground">
          Each new paper is dated on the exam date, from 9:00 AM to 4:00 PM. The exam timetable uses those times.
        </p>
      ) : null}
      {summary.updates > 0 ? (
        <p className="text-sm">
          {summary.updates === 1
            ? "This replaces 1 mark that is already stored."
            : `This replaces ${summary.updates} marks that are already stored.`}
        </p>
      ) : null}
      {summary.ready > 0 || summary.updates > 0 ? (
        <p className="text-sm text-muted-foreground">
          {summary.students} student{summary.students === 1 ? "" : "s"}, {summary.subjects} subject{summary.subjects === 1 ? "" : "s"}.
        </p>
      ) : null}

      {result.sections.length > 0 ? (
        <Card className="overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Sections</CardTitle>
          </CardHeader>
          <CardContent className="max-h-64 space-y-2 overflow-auto p-4 pt-0 text-sm">
            {result.sections.map((section) => (
              <p key={section.sectionId}>
                {section.grade} {section.section}: {section.marksAfterConfirm} marks across {section.subjectsInFile} of {section.sectionSubjectCount} subjects.
              </p>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {shown.map((row) => (
        <p key={`${row.row}-${row.subject}`} className="text-sm text-muted-foreground">
          {row.studentName} · {row.subject} · {scoreLabel(row)} · {row.action === "replace" ? "replaces the stored mark" : "new mark"}
        </p>
      ))}
      {extraRows > 0 ? <p className="text-xs text-muted-foreground">and {extraRows} more rows</p> : null}
      {nothingToWrite(result) ? <p className="text-sm">Nothing new to import.</p> : null}
      <ReasonList title="Skipped" items={result.skipped} tone="destructive" />
      <ReasonList title="Unchanged" items={result.unchanged} tone="muted" />
    </div>
  )
}

function scoreLabel(row: ResultImportSample) {
  if (row.absent) return "Absent"
  if (row.marks == null) return ""
  return `${row.marks}/${row.max}`
}

function ReasonList({
  title,
  items,
  tone,
}: {
  title: string
  items: Array<{ row: number; message: string }>
  tone: "destructive" | "muted"
}) {
  if (items.length === 0) return null
  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      <CardContent className="max-h-80 space-y-2 overflow-auto p-4 pt-0 text-sm">
        {items.map((item, index) => (
          <p key={`${item.row}-${index}`} className={tone === "destructive" ? "text-destructive" : "text-muted-foreground"}>
            Row {item.row}: {item.message}
          </p>
        ))}
      </CardContent>
    </Card>
  )
}

function CommittedResult({ result, onReset }: { result: ResultImportResult; onReset: () => void }) {
  const saved = result.summary.ready
  const updates = result.summary.updates
  const skipped = result.summary.skipped
  const parts = [
    saved ? `${saved} mark${saved === 1 ? "" : "s"}` : "",
    updates ? `${updates} replacement${updates === 1 ? "" : "s"}` : "",
  ].filter(Boolean)
  return (
    <div className="space-y-6">
      <div className="text-center">
        <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-emerald-500" />
        <h2 className="text-xl font-semibold">Import complete</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {parts.length > 0
            ? `Saved ${parts.join(" and ")}${skipped ? `. ${skipped} rows were skipped.` : "."}`
            : "Nothing new was saved."}
        </p>
        {result.createdExam && saved === 0 && updates === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">The exam was added, and no marks were saved.</p>
        ) : null}
      </div>
      {skipped > 0 ? (
        <div className="space-y-3">
          <div className="flex items-start gap-2 text-sm text-amber-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>Skipped rows were not saved. Fix those in the file and import again, or enter them by hand.</p>
          </div>
          <ReasonList title="Skipped" items={result.skipped} tone="destructive" />
        </div>
      ) : null}
      <div className="flex justify-center gap-3">
        <Button variant="outline" onClick={onReset}>
          Import another
        </Button>
        <Button asChild>
          <Link href="/exams">Open Exams</Link>
        </Button>
      </div>
    </div>
  )
}
