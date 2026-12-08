"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { motion } from "framer-motion"
import { useRouter, useSearchParams } from "next/navigation"
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Clock3,
  Copy,
  FileText,
  Loader2,
  Plus,
  Target,
  Trash2,
} from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { TimePickerInput } from "@/components/ui/time-picker"
import { DatePickerInput } from "@/components/ui/date-picker"
import {
  useExams,
  useCreateExamSchedule,
  useExamSchedule,
  useUpdateExamSchedule,
  useUpsertExamPapers,
} from "@/hooks/use-exams"
import { useCourses } from "@/hooks/use-courses"
import { useGrades } from "@/hooks/use-grades"
import { useSections, useSection } from "@/hooks/use-sections"
import { useSectionSubjects } from "@/hooks/use-section-subjects"
import { useTeachingStaff } from "@/hooks/use-teachers"
import { RoomSelectorDialog } from "@/components/shared/room-selector-dialog"
import { toast } from "@/components/ui/sonner"
import Link from "next/link"
import type { Exam, ExamSchedulePaper, PaperBreakupTemplateItem } from "@/lib/api/exams"

interface PaperRow {
  id: string
  sectionSubjectId: string
  examDate: string
  startTime: string
  endTime: string
  durationMinutes: string
  maxMarks: string
  passMarks: string
  roomId: string
  roomDisplay: string
  inChargeId: string
  /** Preserve topic shares when saving edits */
  breakupTemplate?: PaperBreakupTemplateItem[] | null
}

function parseYmd(value?: string): Date | undefined {
  if (!value) return undefined
  const [year, month, day] = value.split("-").map(Number)
  if (!year || !month || !day) return undefined
  return new Date(year, month - 1, day)
}

function formatYmd(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function listDaysInclusive(startDate: string, endDate: string): string[] {
  const start = parseYmd(startDate)
  const end = parseYmd(endDate)
  if (!start) return []
  if (!end || end < start) return [formatYmd(start)]
  const days: string[] = []
  const cursor = new Date(start)
  while (cursor <= end) {
    days.push(formatYmd(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }
  return days
}

const PAPER_START_SLOTS = ["09:00", "11:30", "14:00"]

function addMinutesToTime(hhmm: string, minutes: number): string {
  const [hours, mins] = hhmm.split(":").map(Number)
  const total = hours * 60 + mins + minutes
  const nextHours = Math.floor(total / 60)
  const nextMins = total % 60
  return `${String(nextHours).padStart(2, "0")}:${String(nextMins).padStart(2, "0")}`
}

function slotForPaper(index: number, days: string[]) {
  const dayCount = Math.max(days.length, 1)
  const examDate = days[index % dayCount] || ""
  const startTime = PAPER_START_SLOTS[Math.floor(index / dayCount) % PAPER_START_SLOTS.length]
  const endTime = addMinutesToTime(startTime, 120)
  return { examDate, startTime, endTime, durationMinutes: "120" }
}

function distributePaperSlots(rows: PaperRow[], startDate: string, endDate: string): PaperRow[] {
  const days = listDaysInclusive(startDate, endDate)
  return rows.map((row, index) => ({ ...row, ...slotForPaper(index, days) }))
}

function calculateDuration(startTime: string, endTime: string): string {
  if (!startTime || !endTime) return ""
  const [startH, startM] = startTime.split(":").map(Number)
  const [endH, endM] = endTime.split(":").map(Number)
  if (isNaN(startH) || isNaN(startM) || isNaN(endH) || isNaN(endM)) return ""
  const startMinutes = startH * 60 + startM
  const endMinutes = endH * 60 + endM
  if (endMinutes <= startMinutes) return ""
  return String(endMinutes - startMinutes)
}

/** DB stores minutes from midnight; UI uses HH:mm. */
function minutesToTime(value: unknown): string {
  if (value == null || value === "") return ""
  if (typeof value === "string" && value.includes(":")) {
    const [h, m] = value.split(":")
    if (h != null && m != null) return `${h.padStart(2, "0")}:${m.padStart(2, "0")}`
    return value
  }
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) return ""
  const hours = Math.floor(n / 60)
  const minutes = Math.round(n % 60)
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`
}

function paperToRow(paper: ExamSchedulePaper): PaperRow {
  const startTime = minutesToTime(paper.startTime)
  const endTime = minutesToTime(paper.endTime)
  return {
    id: paper.id || crypto.randomUUID(),
    sectionSubjectId: paper.sectionSubjectId || "",
    examDate: paper.examDate ? String(paper.examDate).split("T")[0] : "",
    startTime,
    endTime,
    durationMinutes:
      paper.durationMinutes != null
        ? String(paper.durationMinutes)
        : calculateDuration(startTime, endTime),
    maxMarks: paper.maxMarks != null ? String(paper.maxMarks) : "",
    passMarks: paper.passMarks != null ? String(paper.passMarks) : "",
    roomId: paper.room || "",
    roomDisplay: paper.room || "",
    inChargeId: paper.inChargeId || "",
    breakupTemplate: paper.breakupTemplate ?? null,
  }
}

export interface ExamScheduleFormProps {
  mode: "create" | "edit"
  scheduleId?: string
}

export function ExamScheduleForm({ mode, scheduleId }: ExamScheduleFormProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const isEdit = mode === "edit"
  const createSchedule = useCreateExamSchedule()
  const updateSchedule = useUpdateExamSchedule()
  const upsertPapers = useUpsertExamPapers()

  const { data: scheduleResponse, isLoading: scheduleLoading } = useExamSchedule(
    isEdit ? scheduleId || null : null,
  )
  const schedule = scheduleResponse?.data

  // Prefill exam when arriving from Exams → Schedules → Create
  const examIdFromQuery = !isEdit ? searchParams.get("examId") || "" : ""

  const [selectedOption, setSelectedOption] = useState<string>(examIdFromQuery || "")
  const [selectedCourseId, setSelectedCourseId] = useState<string>("")
  const [selectedGradeId, setSelectedGradeId] = useState<string>("")
  const [selectedSectionId, setSelectedSectionId] = useState<string>("")

  const [scheduleName, setScheduleName] = useState("")
  const [scheduleDescription, setScheduleDescription] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [paperRows, setPaperRows] = useState<PaperRow[]>([])
  const [hydrated, setHydrated] = useState(!isEdit)
  const [submitting, setSubmitting] = useState(false)

  /** Prevent hierarchy resets while binding edit data */
  const suppressHierarchyReset = useRef(isEdit)
  const skipNextDateSpread = useRef(true)
  const lastSpreadRange = useRef({ startDate: "", endDate: "" })

  const { data: examsData } = useExams()
  const { data: coursesData } = useCourses()
  const { data: gradesData } = useGrades(selectedCourseId)
  const { data: sections } = useSections(selectedGradeId, selectedCourseId)
  const { data: teachers } = useTeachingStaff()
  const { data: sectionDetailResponse } = useSection(
    isEdit && schedule?.sectionId && !hydrated ? schedule.sectionId : "",
  )

  const exams: Exam[] = examsData || []
  const courses: any[] = (coursesData as any)?.data?.rows || (coursesData as any)?.rows || []
  const grades: any[] = (gradesData as any)?.rows || (gradesData as any) || []
  const sectionsList: any[] = (sections as any)?.data?.rows || (sections as any)?.rows || []

  const sectionSubjects = useSectionSubjects(
    selectedSectionId ? { sectionId: selectedSectionId } : undefined,
  )
  const sectionSubjectsData = sectionSubjects.data || []

  const isCustomExam = selectedOption === "__custom__"
  const selectedExam =
    !isCustomExam && selectedOption ? exams.find((e) => e.id === selectedOption) : null

  // When an admin exam is selected (create flow), auto-fill metadata
  useEffect(() => {
    if (isEdit || !selectedExam) return
    setScheduleName(selectedExam.name + " Schedule")
    setStartDate(selectedExam.startDate?.split("T")[0] || "")
    setEndDate(selectedExam.endDate?.split("T")[0] || "")
  }, [selectedExam, isEdit])

  // Hydrate edit form from schedule + section hierarchy
  useEffect(() => {
    if (!isEdit || hydrated || !schedule) return

    const sectionFromSchedule = schedule.section
    const sectionFromApi = (sectionDetailResponse as any)?.data || sectionDetailResponse
    const gradeId =
      sectionFromSchedule?.grade?.id ||
      sectionFromSchedule?.gradeId ||
      sectionFromApi?.gradeId ||
      sectionFromApi?.grade?.id ||
      ""
    const courseId =
      sectionFromSchedule?.grade?.courseId ||
      sectionFromApi?.grade?.courseId ||
      ""

    // Wait for section detail when schedule payload lacks courseId
    if (!courseId && schedule.sectionId && !sectionFromApi) return

    suppressHierarchyReset.current = true

    setSelectedOption(schedule.examId || "__custom__")
    if (courseId) setSelectedCourseId(courseId)
    if (gradeId) setSelectedGradeId(gradeId)
    setSelectedSectionId(schedule.sectionId || "")
    setScheduleName(schedule.name || "")
    setScheduleDescription(schedule.description || "")
    setStartDate(schedule.startDate ? String(schedule.startDate).split("T")[0] : "")
    setEndDate(schedule.endDate ? String(schedule.endDate).split("T")[0] : "")

    const papers: ExamSchedulePaper[] = Array.isArray(schedule.papers)
      ? (schedule.papers as ExamSchedulePaper[])
      : []
    setPaperRows(papers.map((p: ExamSchedulePaper) => paperToRow(p)))
    lastSpreadRange.current = {
      startDate: schedule.startDate ? String(schedule.startDate).split("T")[0] : "",
      endDate: schedule.endDate ? String(schedule.endDate).split("T")[0] : "",
    }
    skipNextDateSpread.current = true

    setHydrated(true)
    // Allow user-driven hierarchy changes after paint
    requestAnimationFrame(() => {
      suppressHierarchyReset.current = false
    })
  }, [isEdit, hydrated, schedule, sectionDetailResponse])

  // When section changes (create), pre-populate paper rows with section subjects
  useEffect(() => {
    if (!selectedSectionId || sectionSubjectsData.length === 0) return
    if (isEdit && !hydrated) return

    const existingSubjectIds = paperRows.map((r) => r.sectionSubjectId)
    const newRows: PaperRow[] = []

    sectionSubjectsData.forEach((ss: any) => {
      if (!existingSubjectIds.includes(ss.id)) {
        // On edit hydrate, don't auto-add missing subjects unless user just changed section
        if (isEdit && suppressHierarchyReset.current) return
        const days = listDaysInclusive(startDate, endDate || startDate)
        const slot = slotForPaper(existingSubjectIds.length + newRows.length, days)
        newRows.push({
          id: crypto.randomUUID(),
          sectionSubjectId: ss.id,
          examDate: slot.examDate,
          startTime: slot.startTime,
          endTime: slot.endTime,
          durationMinutes: slot.durationMinutes,
          maxMarks: "100",
          passMarks: "35",
          roomId: "",
          roomDisplay: "",
          inChargeId: "",
          breakupTemplate: null,
        })
      }
    })

    if (newRows.length > 0 && !isEdit) {
      setPaperRows((prev) => [...prev, ...newRows])
    }
  }, [selectedSectionId, sectionSubjectsData, isEdit, hydrated])

  // Reset grade when course changes (user action only)
  useEffect(() => {
    if (suppressHierarchyReset.current || !hydrated) return
    setSelectedGradeId("")
    setSelectedSectionId("")
    setPaperRows([])
  }, [selectedCourseId])

  // Spread subject papers across the schedule date range when it changes.
  useEffect(() => {
    if (!startDate || !endDate || paperRows.length === 0) {
      lastSpreadRange.current = { startDate, endDate }
      return
    }
    if (
      lastSpreadRange.current.startDate === startDate &&
      lastSpreadRange.current.endDate === endDate
    ) {
      return
    }
    lastSpreadRange.current = { startDate, endDate }
    if (skipNextDateSpread.current) {
      skipNextDateSpread.current = false
      return
    }
    setPaperRows((prev) => distributePaperSlots(prev, startDate, endDate))
    toast.message("Subject dates were spread across the selected schedule dates.")
  }, [startDate, endDate, paperRows.length])

  // Reset section when grade changes (user action only)
  useEffect(() => {
    if (suppressHierarchyReset.current || !hydrated) return
    setSelectedSectionId("")
    setPaperRows([])
  }, [selectedGradeId])

  const handleAddRow = () => {
    if (!selectedSectionId) {
      toast.error("Please select a section first")
      return
    }
    const days = listDaysInclusive(startDate, endDate || startDate)
    const slot = slotForPaper(paperRows.length, days)
    setPaperRows((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        sectionSubjectId: "",
        examDate: slot.examDate,
        startTime: slot.startTime,
        endTime: slot.endTime,
        durationMinutes: slot.durationMinutes,
        maxMarks: "100",
        passMarks: "35",
        roomId: "",
        roomDisplay: "",
        inChargeId: "",
        breakupTemplate: null,
      },
    ])
  }

  const handleRemoveRow = (rowId: string) => {
    setPaperRows((prev) => prev.filter((r) => r.id !== rowId))
  }

  const handleRowChange = (rowId: string, field: keyof PaperRow, value: string) => {
    setPaperRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r
        const updated = { ...r, [field]: value }
        if (field === "startTime" || field === "endTime") {
          updated.durationMinutes = calculateDuration(
            field === "startTime" ? value : r.startTime,
            field === "endTime" ? value : r.endTime,
          )
        }
        return updated
      }),
    )
  }

  const handleRoomSelect = (rowId: string, info: { roomId: string; display: string }) => {
    setPaperRows((prev) =>
      prev.map((r) =>
        r.id === rowId ? { ...r, roomId: info.roomId, roomDisplay: info.display } : r,
      ),
    )
  }

  const handleCopyFromAbove = (rowIndex: number) => {
    if (rowIndex < 1) return
    setPaperRows((previousRows) => {
      const source = previousRows[rowIndex - 1]
      if (!source) return previousRows
      return previousRows.map((row, index) =>
        index === rowIndex
          ? {
              ...row,
              examDate: source.examDate,
              startTime: source.startTime,
              endTime: source.endTime,
              durationMinutes: source.durationMinutes,
              roomId: source.roomId,
              roomDisplay: source.roomDisplay,
            }
          : row,
      )
    })
    toast.success("Date, time, and classroom copied from the row above")
  }

  const buildPapersPayload = useCallback(() => {
    return paperRows
      .filter((r) => r.sectionSubjectId && r.examDate)
      .map((p) => ({
        sectionSubjectId: p.sectionSubjectId,
        examDate: p.examDate,
        startTime: p.startTime || "",
        endTime: p.endTime || "",
        durationMinutes: p.durationMinutes ? Number.parseInt(p.durationMinutes) : undefined,
        room: p.roomId || undefined,
        inChargeId: p.inChargeId || undefined,
        maxMarks: p.maxMarks ? Number.parseInt(p.maxMarks) : undefined,
        passMarks: p.passMarks ? Number.parseInt(p.passMarks) : undefined,
        breakupTemplate: p.breakupTemplate ?? null,
      }))
  }, [paperRows])

  const handleSubmit = async () => {
    if (!selectedSectionId) {
      toast.error("Please select a section")
      return
    }
    if (!scheduleName) {
      toast.error("Schedule name is required")
      return
    }
    if (!startDate || !endDate) {
      toast.error("Start and end dates are required")
      return
    }

    const validPapers = buildPapersPayload()
    if (validPapers.length === 0) {
      toast.error("Please add at least one subject paper with a date")
      return
    }
    const rangeDays = listDaysInclusive(startDate, endDate)
    if (rangeDays.length > 1) {
      const slots = new Set(validPapers.map((paper) => `${paper.examDate}|${paper.startTime}|${paper.endTime}`))
      if (slots.size === 1) {
        toast.error(
          "You selected more than one date, but every subject has the same date and time. Spread the papers across the schedule dates.",
        )
        return
      }
    }

    setSubmitting(true)
    try {
      if (isEdit && scheduleId) {
        await updateSchedule.mutateAsync({
          id: scheduleId,
          data: {
            examId: isCustomExam ? null : selectedOption || null,
            sectionId: selectedSectionId,
            name: scheduleName,
            description: scheduleDescription || undefined,
            startDate,
            endDate,
          } as any,
        })
        await upsertPapers.mutateAsync({
          scheduleId,
          papers: validPapers,
        })
        router.push("/exam-schedules")
      } else {
        await createSchedule.mutateAsync({
          examId: isCustomExam ? undefined : selectedOption || undefined,
          sectionId: selectedSectionId,
          name: scheduleName,
          description: scheduleDescription || undefined,
          startDate,
          endDate,
          papers: validPapers,
        })
        router.push("/exam-schedules")
      }
    } catch (error) {
      // Error handled by mutation toasts
    } finally {
      setSubmitting(false)
    }
  }

  const adminExams = exams.filter((e) => e.source === "admin" && e.status !== "cancelled")
  const pending = submitting || createSchedule.isPending || updateSchedule.isPending || upsertPapers.isPending
  // Always return to exam schedules list (not exams blueprint page)
  const backHref = "/exam-schedules"

  if (isEdit && scheduleLoading && !schedule) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (isEdit && !scheduleLoading && !schedule) {
    return (
      <div className="space-y-4 py-12 text-center">
        <p className="text-muted-foreground">Schedule not found.</p>
        <Button asChild variant="outline">
          <Link href="/exam-schedules">Back to schedules</Link>
        </Button>
      </div>
    )
  }

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <Breadcrumbs
        items={[
          { label: "Exams", href: "/exams" },
          { label: "Exam Schedules", href: "/exam-schedules" },
          { label: isEdit ? "Edit Schedule" : "Create Schedule" },
        ]}
      />
      <PageHeader
        title={isEdit ? "Edit Exam Schedule" : "Create Exam Schedule"}
        description={
          isEdit
            ? "Update exam, class, dates, and subject papers for this schedule"
            : "Plan subject dates, times, rooms, and invigilators for a section"
        }
      >
        <Button variant="outline" size="sm" asChild>
          <Link href={backHref}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Link>
        </Button>
      </PageHeader>

      <div className="max-w-[1500px] space-y-4">
        <div className="grid items-stretch gap-4 xl:grid-cols-2">
          <Card className="h-full gap-0 overflow-hidden border-border/70 py-0 shadow-sm">
            <div className="h-0.5 bg-gradient-to-r from-blue-500 to-indigo-500" />
            <CardHeader className="border-b border-border/60 bg-gradient-to-r from-blue-50/70 to-transparent px-5 py-4 dark:from-blue-950/20">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-100 to-indigo-100 text-blue-600 ring-1 ring-blue-200/70 dark:from-blue-950/70 dark:to-indigo-950/60 dark:text-blue-400">
                  <BookOpen className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-base">Exam & Class</CardTitle>
                  <CardDescription className="mt-0.5 text-xs">
                    Choose the exam and target section.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 px-5 py-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">
                  Exam <span className="text-destructive">*</span>
                </Label>
                <Select value={selectedOption} onValueChange={setSelectedOption}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select exam" />
                  </SelectTrigger>
                  <SelectContent>
                    {adminExams.length > 0 && (
                      <>
                        <div className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Admin-released
                        </div>
                        {adminExams.map((exam) => (
                          <SelectItem key={exam.id} value={exam.id}>
                            {exam.name} ({exam.examType})
                          </SelectItem>
                        ))}
                      </>
                    )}
                    {/* Keep linked exam visible even if not in admin list */}
                    {selectedOption &&
                      selectedOption !== "__custom__" &&
                      !adminExams.some((e) => e.id === selectedOption) &&
                      schedule?.exam && (
                        <SelectItem value={selectedOption}>
                          {schedule.exam.name}
                        </SelectItem>
                      )}
                    <div className="mt-1 border-t px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Custom
                    </div>
                    <SelectItem value="__custom__">Custom Exam</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">
                  Course <span className="text-destructive">*</span>
                </Label>
                <Select value={selectedCourseId} onValueChange={setSelectedCourseId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select course" />
                  </SelectTrigger>
                  <SelectContent>
                    {courses.map((course: any) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.courseName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">
                  Grade <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={selectedGradeId}
                  onValueChange={setSelectedGradeId}
                  disabled={!selectedCourseId}
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={selectedCourseId ? "Select grade" : "Select course first"}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {grades.map((grade: any) => (
                      <SelectItem key={grade.id} value={grade.id}>
                        {grade.gradeName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">
                  Section <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={selectedSectionId}
                  onValueChange={setSelectedSectionId}
                  disabled={!selectedGradeId}
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={selectedGradeId ? "Select section" : "Select grade first"}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {sectionsList.map((section: any) => (
                      <SelectItem key={section.id} value={section.id}>
                        {section.sectionName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card className="h-full gap-0 overflow-hidden border-border/70 py-0 shadow-sm">
            <div className="h-0.5 bg-gradient-to-r from-violet-500 to-fuchsia-500" />
            <CardHeader className="border-b border-border/60 bg-gradient-to-r from-violet-50/70 to-transparent px-5 py-4 dark:from-violet-950/20">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-100 to-fuchsia-100 text-violet-600 ring-1 ring-violet-200/70 dark:from-violet-950/70 dark:to-fuchsia-950/60 dark:text-violet-400">
                  <CalendarDays className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-base">Schedule Details</CardTitle>
                  <CardDescription className="mt-0.5 text-xs">
                    Name and define the schedule period.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 px-5 py-4">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    Schedule Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    placeholder="e.g., Quarterly 2026 – Section A"
                    maxLength={80}
                    value={scheduleName}
                    onChange={(event) => setScheduleName(event.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs">Description</Label>
                    <span className="text-[10px] text-muted-foreground">Optional</span>
                  </div>
                  <Textarea
                    rows={1}
                    placeholder="Short note"
                    value={scheduleDescription}
                    onChange={(event) => setScheduleDescription(event.target.value)}
                    className="min-h-9 resize-none py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="scheduleStartDate" className="text-xs">
                    Start Date <span className="text-destructive">*</span>
                  </Label>
                  <DatePickerInput
                    value={parseYmd(startDate)}
                    maxDate={parseYmd(endDate)}
                    onChange={(date) => date && setStartDate(formatYmd(date))}
                    placeholder="Start date"
                    buttonClassName="h-9"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="scheduleEndDate" className="text-xs">
                    End Date <span className="text-destructive">*</span>
                  </Label>
                  <DatePickerInput
                    value={parseYmd(endDate)}
                    minDate={parseYmd(startDate)}
                    onChange={(date) => date && setEndDate(formatYmd(date))}
                    placeholder="End date"
                    buttonClassName="h-9"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="gap-0 overflow-hidden border-border/70 py-0 shadow-sm">
          <div className="h-0.5 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500" />
          <CardHeader
            className="flex-row items-center justify-between gap-3 border-b border-border/60 bg-gradient-to-r from-emerald-50/60 to-transparent px-5 py-4 dark:from-emerald-950/20"
            style={{ display: "flex" }}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-100 to-cyan-100 text-emerald-600 ring-1 ring-emerald-200/70 dark:from-emerald-950/70 dark:to-cyan-950/60 dark:text-emerald-400">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-base">Subject Schedule</CardTitle>
                <CardDescription className="mt-0.5 text-xs">
                  Add a date, time, room, and invigilator for each paper.
                  {isEdit && (
                    <span className="ml-1">
                      Topic mark shares are managed on{" "}
                      <Link
                        href={`/exams/schedules/${scheduleId}/papers`}
                        className="font-medium text-primary underline-offset-2 hover:underline"
                      >
                        Manage Papers
                      </Link>
                      .
                    </span>
                  )}
                </CardDescription>
              </div>
            </div>
            {selectedSectionId && (
              <div className="flex shrink-0 gap-2">
                {paperRows.length > 0 && startDate && endDate && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setPaperRows((prev) => distributePaperSlots(prev, startDate, endDate))
                      lastSpreadRange.current = { startDate, endDate }
                      toast.success("Papers spread across the selected dates")
                    }}
                    className="h-8"
                  >
                    <CalendarDays className="mr-1 h-3.5 w-3.5" />
                    Spread across dates
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddRow}
                  className="h-8"
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Add subject
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent className="px-5 py-4">
            {!selectedSectionId ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-8 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <Target className="h-4 w-4" />
                </div>
                <p className="mt-2 text-sm font-medium">Select a class to begin</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Choose the course, grade, and section above to load its subjects.
                </p>
              </div>
            ) : paperRows.length === 0 ? (
              <button
                type="button"
                onClick={handleAddRow}
                className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-border py-7 text-center transition-colors hover:border-primary/40 hover:bg-primary/[0.025]"
              >
                <Plus className="h-5 w-5 text-muted-foreground" />
                <span className="mt-2 text-sm font-medium">Add the first subject</span>
              </button>
            ) : (
              <>
                <div className="space-y-3 md:hidden">
                  {paperRows.map((row, rowIndex) => (
                    <PaperRowEditor
                      key={row.id}
                      row={row}
                      rowIndex={rowIndex}
                      layout="card"
                      startDate={startDate}
                      endDate={endDate}
                      sectionSubjectsData={sectionSubjectsData}
                      teachers={teachers || []}
                      onRowChange={handleRowChange}
                      onRoomSelect={handleRoomSelect}
                      onCopyFromAbove={handleCopyFromAbove}
                      onRemove={handleRemoveRow}
                    />
                  ))}
                  <div className="flex items-center gap-1.5 px-1 text-[10px] text-muted-foreground">
                    <Copy className="h-3 w-3" />
                    Use the copy action to reuse the previous row&apos;s date, time, and classroom.
                  </div>
                </div>
                <div className="hidden overflow-x-auto rounded-xl border border-border/60 bg-muted/10 md:block">
                  <div className="space-y-1.5 p-2" style={{ minWidth: 1330 }}>
                    <div
                      className="grid items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"
                      style={{
                        gridTemplateColumns:
                          "170px 150px 125px 125px 75px 75px 75px minmax(170px, 1fr) 170px 126px",
                      }}
                    >
                      <span>Subject</span>
                      <span>Date</span>
                      <span>From</span>
                      <span>To</span>
                      <span>Duration</span>
                      <span>Max</span>
                      <span>Pass</span>
                      <span>Classroom</span>
                      <span>In-charge</span>
                      <span className="text-right">Actions</span>
                    </div>
                    {paperRows.map((row, rowIndex) => (
                      <PaperRowEditor
                        key={row.id}
                        row={row}
                        rowIndex={rowIndex}
                        layout="grid"
                        startDate={startDate}
                        endDate={endDate}
                        sectionSubjectsData={sectionSubjectsData}
                        teachers={teachers || []}
                        onRowChange={handleRowChange}
                        onRoomSelect={handleRoomSelect}
                        onCopyFromAbove={handleCopyFromAbove}
                        onRemove={handleRemoveRow}
                      />
                    ))}
                    <div className="flex items-center gap-1.5 px-1 py-1 text-[10px] text-muted-foreground">
                      <Copy className="h-3 w-3" />
                      Use the copy action to reuse the previous row&apos;s date, time, and classroom.
                    </div>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <div className="flex items-center justify-between rounded-xl border border-border/60 bg-card/80 px-4 py-3 shadow-sm">
          <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
            <Clock3 className="h-3.5 w-3.5" />
            Duration is calculated automatically from the selected times.
          </div>
          <div className="ml-auto flex gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href={backHref}>Cancel</Link>
            </Button>
            <Button size="sm" onClick={handleSubmit} disabled={pending || (isEdit && !hydrated)}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEdit ? "Save changes" : "Create Schedule"}
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

const PAPER_GRID_COLUMNS =
  "170px 150px 125px 125px 75px 75px 75px minmax(170px, 1fr) 170px 126px"

function PaperRowEditor({
  row,
  rowIndex,
  layout,
  startDate,
  endDate,
  sectionSubjectsData,
  teachers,
  onRowChange,
  onRoomSelect,
  onCopyFromAbove,
  onRemove,
}: {
  row: PaperRow
  rowIndex: number
  layout: "grid" | "card"
  startDate: string
  endDate: string
  sectionSubjectsData: Array<{ id: string; subject?: { subjectName?: string | null } | null }>
  teachers: Array<{ id: string; fullName?: string | null }>
  onRowChange: (rowId: string, field: keyof PaperRow, value: string) => void
  onRoomSelect: (rowId: string, info: { roomId: string; display: string }) => void
  onCopyFromAbove: (rowIndex: number) => void
  onRemove: (rowId: string) => void
}) {
  const subjectSelect = (
    <Select
      value={row.sectionSubjectId}
      onValueChange={(value) => onRowChange(row.id, "sectionSubjectId", value)}
    >
      <SelectTrigger className="h-9">
        <SelectValue placeholder="Subject" />
      </SelectTrigger>
      <SelectContent>
        {sectionSubjectsData.map((subject) => (
          <SelectItem key={subject.id} value={subject.id}>
            {subject.subject?.subjectName || "Unknown"}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
  const dateInput = (
    <DatePickerInput
      value={parseYmd(row.examDate)}
      minDate={parseYmd(startDate)}
      maxDate={parseYmd(endDate)}
      onChange={(date) => date && onRowChange(row.id, "examDate", formatYmd(date))}
      placeholder="Date"
      buttonClassName="h-9 px-2 text-xs"
    />
  )
  const startTime = (
    <TimePickerInput
      value={row.startTime}
      onChange={(value) => onRowChange(row.id, "startTime", value)}
      placeholder="Start time"
      className="px-2 text-xs"
    />
  )
  const endTime = (
    <TimePickerInput
      value={row.endTime}
      onChange={(value) => onRowChange(row.id, "endTime", value)}
      placeholder="End time"
      className="px-2 text-xs"
    />
  )
  const duration = (
    <div
      className="flex h-9 items-center justify-center rounded-md border border-input bg-muted/40 text-xs text-muted-foreground"
      title="Calculated automatically"
    >
      {row.durationMinutes ? `${row.durationMinutes}m` : "—"}
    </div>
  )
  const maxMarks = (
    <Input
      type="number"
      aria-label="Maximum marks"
      placeholder="100"
      value={row.maxMarks}
      onChange={(event) => onRowChange(row.id, "maxMarks", event.target.value)}
      className="h-9 px-2"
      min={1}
    />
  )
  const passMarks = (
    <Input
      type="number"
      aria-label="Pass marks"
      placeholder="35"
      value={row.passMarks}
      onChange={(event) => onRowChange(row.id, "passMarks", event.target.value)}
      className="h-9 px-2"
      min={1}
    />
  )
  const classroom = (
    <RoomSelectorDialog
      selectedRoomId={row.roomId}
      onRoomSelect={(info) => onRoomSelect(row.id, info)}
      triggerLabel={row.roomDisplay || "Select classroom"}
      triggerClassName="h-9"
    />
  )
  const inCharge = (
    <Select value={row.inChargeId} onValueChange={(value) => onRowChange(row.id, "inChargeId", value)}>
      <SelectTrigger className="h-9">
        <SelectValue placeholder="Select teacher" />
      </SelectTrigger>
      <SelectContent>
        {teachers.map((teacher) => (
          <SelectItem key={teacher.id} value={teacher.id}>
            {teacher.fullName}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
  const actions = (
    <div className="flex justify-end gap-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={rowIndex === 0}
        onClick={() => onCopyFromAbove(rowIndex)}
        className="h-8 px-2 text-[10px] text-muted-foreground hover:text-primary"
        title={rowIndex === 0 ? "No row above" : "Copy date, time, and classroom from above"}
        aria-label="Copy date, time, and classroom from above"
      >
        <Copy className="mr-1 h-3.5 w-3.5" />
        Copy above
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => onRemove(row.id)}
        className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        aria-label="Remove subject row"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  )

  if (layout === "card") {
    return (
      <div className="space-y-3 rounded-xl border border-border/60 bg-background p-3 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold">Subject {rowIndex + 1}</span>
          {actions}
        </div>
        <div className="space-y-1.5">
          <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Subject</Label>
          {subjectSelect}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1.5">
            <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Date</Label>
            {dateInput}
          </div>
          <div className="space-y-1.5">
            <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Duration</Label>
            {duration}
          </div>
          <div className="space-y-1.5">
            <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">From</Label>
            {startTime}
          </div>
          <div className="space-y-1.5">
            <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">To</Label>
            {endTime}
          </div>
          <div className="space-y-1.5">
            <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Max</Label>
            {maxMarks}
          </div>
          <div className="space-y-1.5">
            <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Pass</Label>
            {passMarks}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Classroom</Label>
          {classroom}
        </div>
        <div className="space-y-1.5">
          <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">In-charge</Label>
          {inCharge}
        </div>
      </div>
    )
  }

  return (
    <div
      className="grid items-center gap-2 rounded-lg border border-border/60 bg-background p-2.5 shadow-xs transition-all hover:border-primary/20 hover:shadow-sm"
      style={{ gridTemplateColumns: PAPER_GRID_COLUMNS }}
    >
      {subjectSelect}
      {dateInput}
      {startTime}
      {endTime}
      {duration}
      {maxMarks}
      {passMarks}
      {classroom}
      {inCharge}
      {actions}
    </div>
  )
}
