"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { FileText, Plus, ArrowLeft, Trash2, Loader2, ListTree } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { DownloadPdfButton } from "@/components/print/download-pdf-button"
import { printDocumentsApi } from "@/lib/api/print-documents"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  useExamPapers,
  useUpdateExamPaper,
  useDeleteExamPaper,
  useExamSchedule,
} from "@/hooks/use-exams"
import { useSectionSubjects } from "@/hooks/use-section-subjects"
import { useTeachingStaff } from "@/hooks/use-teachers"
import { useActiveAcademicYear } from "@/hooks/use-academic-years"
import { RoomSelectorDialog } from "@/components/shared/room-selector-dialog"
import { PaperBreakupEditor } from "@/components/exams/paper-breakup-editor"
import { toast } from "@/components/ui/sonner"
import Link from "next/link"
import { useParams } from "next/navigation"
import type { ExamSchedulePaper, PaperBreakupTemplateItem } from "@/lib/api/exams"

/**
 * Calculate duration in minutes between two time strings (HH:mm)
 */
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

/** DB stores minutes from midnight; native time inputs need HH:mm. */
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

function toDateInputValue(value: unknown): string {
  if (!value) return ""
  const raw = String(value)
  const datePart = raw.includes("T") ? raw.split("T")[0] : raw.split(" ")[0]
  return /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? datePart : ""
}

function templateShareSum(template: PaperBreakupTemplateItem[] | null | undefined) {
  if (!Array.isArray(template) || template.length === 0) return 0
  return template.reduce((s, t) => s + (Number(t.maxMarks) || 0), 0)
}

export default function SchedulePapersPage() {
  const params = useParams()
  const scheduleId = params.scheduleId as string

  const { data: schedule } = useExamSchedule(scheduleId)
  const { data: papersData, isLoading, refetch } = useExamPapers(scheduleId)
  const updatePaper = useUpdateExamPaper()
  const deletePaper = useDeleteExamPaper()
  const { data: activeYear } = useActiveAcademicYear()

  const sectionId = schedule?.data?.sectionId
  const academicYearId =
    schedule?.data?.exam?.academicYearId ||
    (activeYear as { data?: { id?: string }; id?: string } | undefined)?.data?.id ||
    (activeYear as { id?: string } | undefined)?.id ||
    null

  const { data: sectionSubjects } = useSectionSubjects(sectionId ? { sectionId } : undefined)
  const { data: teachers } = useTeachingStaff()

  const [newPaper, setNewPaper] = useState({
    sectionSubjectId: "",
    examDate: "",
    startTime: "",
    endTime: "",
    durationMinutes: "",
    roomId: "",
    roomDisplay: "",
    inChargeId: "",
    maxMarks: "100",
    passMarks: "35",
  })

  const [breakupPaper, setBreakupPaper] = useState<ExamSchedulePaper | null>(null)

  const papers: ExamSchedulePaper[] = papersData || []

  useEffect(() => {
    if (newPaper.startTime && newPaper.endTime) {
      const duration = calculateDuration(newPaper.startTime, newPaper.endTime)
      if (duration) {
        setNewPaper((prev) => ({ ...prev, durationMinutes: duration }))
      }
    }
  }, [newPaper.startTime, newPaper.endTime])

  const handleAddPaper = async () => {
    if (!newPaper.sectionSubjectId || !newPaper.examDate) {
      toast.error("Subject and date are required")
      return
    }

    try {
      const existingPapers = papers.map((p) => ({
        sectionSubjectId: p.sectionSubjectId,
        examDate: p.examDate,
        startTime: p.startTime,
        endTime: p.endTime,
        durationMinutes: p.durationMinutes || undefined,
        room: p.room || undefined,
        inChargeId: p.inChargeId || undefined,
        maxMarks: p.maxMarks,
        passMarks: p.passMarks,
        breakupTemplate: p.breakupTemplate ?? null,
      }))

      const updatedPapers = [
        ...existingPapers,
        {
          sectionSubjectId: newPaper.sectionSubjectId,
          examDate: newPaper.examDate,
          startTime: newPaper.startTime || "",
          endTime: newPaper.endTime || "",
          durationMinutes: newPaper.durationMinutes
            ? Number.parseInt(newPaper.durationMinutes)
            : undefined,
          room: newPaper.roomId || undefined,
          inChargeId: newPaper.inChargeId || undefined,
          maxMarks: newPaper.maxMarks ? Number.parseInt(newPaper.maxMarks) : 100,
          passMarks: newPaper.passMarks ? Number.parseInt(newPaper.passMarks) : 35,
          breakupTemplate: null,
        },
      ]

      const response = await fetch(`/api/exams/schedules/${scheduleId}/papers`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ papers: updatedPapers }),
      })

      if (!response.ok) {
        const body = await response.json().catch(() => null)
        throw new Error(body?.error || body?.message || "Failed to add paper")
      }

      setNewPaper({
        sectionSubjectId: "",
        examDate: "",
        startTime: "",
        endTime: "",
        durationMinutes: "",
        roomId: "",
        roomDisplay: "",
        inChargeId: "",
        maxMarks: "100",
        passMarks: "35",
      })
      toast.success("Paper added successfully")
      await refetch()
    } catch (error: any) {
      toast.error(error?.message || "Failed to add paper")
    }
  }

  const handleUpdatePaper = async (paperId: string, field: string, value: string | number | null) => {
    try {
      await updatePaper.mutateAsync({
        id: paperId,
        data: { [field]: value } as any,
      })
    } catch (error: any) {
      toast.error(error?.message || "Failed to update paper")
    }
  }

  const handleDeletePaper = async (paperId: string) => {
    try {
      await deletePaper.mutateAsync(paperId)
      toast.success("Paper removed")
    } catch (error) {
      toast.error("Failed to delete paper")
    }
  }

  const handleSaveBreakup = async (template: PaperBreakupTemplateItem[] | null) => {
    if (!breakupPaper) return
    try {
      await updatePaper.mutateAsync({
        id: breakupPaper.id,
        data: { breakupTemplate: template },
      })
      setBreakupPaper(null)
      await refetch()
    } catch (error: any) {
      toast.error(error?.message || "Failed to save topic shares")
      throw error
    }
  }

  const getSubjectName = (sectionSubjectId: string) => {
    const ss = sectionSubjects?.find((s: any) => s.id === sectionSubjectId)
    return ss?.subject?.subjectName || "Unknown Subject"
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/exam-schedules">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back to Exam Schedules
          </Link>
        </Button>
        {schedule?.data?.examId && (
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/exams/${schedule.data.examId}/schedules`}>
              Exam schedules for this blueprint
            </Link>
          </Button>
        )}
        {scheduleId && (
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/exams/schedules/${scheduleId}/edit`}>Edit schedule</Link>
          </Button>
        )}
      </div>

      <PageHeader
        title={`Papers${schedule?.data?.name ? ` - ${schedule.data.name}` : ""}`}
        description="Configure subjects, total/pass marks, and topic mark shares used at marks entry"
      >
        <DownloadPdfButton
          disabled={!scheduleId}
          onDownload={() => printDocumentsApi.examTimetable(scheduleId)}
        />
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Plus className="h-5 w-5" />
            Add Subject Paper
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="space-y-2">
              <Label>
                Subject <span className="text-destructive">*</span>
              </Label>
              <Select
                value={newPaper.sectionSubjectId}
                onValueChange={(value) =>
                  setNewPaper((prev) => ({ ...prev, sectionSubjectId: value }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  {(sectionSubjects || []).map((ss: any) => (
                    <SelectItem key={ss.id} value={ss.id}>
                      {ss.subject?.subjectName || "Unknown"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>
                Date <span className="text-destructive">*</span>
              </Label>
              <Input
                type="date"
                value={newPaper.examDate}
                onChange={(e) => setNewPaper((prev) => ({ ...prev, examDate: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label>Start Time</Label>
              <Input
                type="time"
                value={newPaper.startTime}
                onChange={(e) => setNewPaper((prev) => ({ ...prev, startTime: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label>End Time</Label>
              <Input
                type="time"
                value={newPaper.endTime}
                onChange={(e) => setNewPaper((prev) => ({ ...prev, endTime: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label>Duration (minutes)</Label>
              <Input
                type="number"
                placeholder="Auto-calculated"
                value={newPaper.durationMinutes}
                readOnly
                className="cursor-not-allowed bg-muted/50"
                tabIndex={-1}
              />
            </div>

            <div className="space-y-2">
              <Label>Total marks</Label>
              <Input
                type="number"
                min={1}
                value={newPaper.maxMarks}
                onChange={(e) => setNewPaper((prev) => ({ ...prev, maxMarks: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label>Pass marks</Label>
              <Input
                type="number"
                min={0}
                value={newPaper.passMarks}
                onChange={(e) => setNewPaper((prev) => ({ ...prev, passMarks: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label>Classroom</Label>
              <RoomSelectorDialog
                selectedRoomId={newPaper.roomId}
                onRoomSelect={(info) =>
                  setNewPaper((prev) => ({
                    ...prev,
                    roomId: info.roomId,
                    roomDisplay: info.display,
                  }))
                }
                triggerLabel={newPaper.roomId ? newPaper.roomDisplay : "Select Room"}
              />
            </div>

            <div className="space-y-2">
              <Label>In-Charge</Label>
              <Select
                value={newPaper.inChargeId}
                onValueChange={(value) =>
                  setNewPaper((prev) => ({ ...prev, inChargeId: value }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select teacher" />
                </SelectTrigger>
                <SelectContent>
                  {(teachers || []).map((teacher: any) => (
                    <SelectItem key={teacher.id} value={teacher.id}>
                      {teacher.fullName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end">
              <Button onClick={handleAddPaper} className="w-full">
                <Plus className="mr-2 h-4 w-4" />
                Add Paper
              </Button>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            After adding a paper, use <strong>Topic shares</strong> to define chapter/topic mark
            allocation. That structure auto-fills when teachers enter marks.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileText className="h-5 w-5" />
            Subject Papers ({papers.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : papers.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground">
              <FileText className="mx-auto mb-3 h-12 w-12 opacity-50" />
              <p>No papers added yet. Add subjects above to create the exam schedule.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b">
                    <th className="px-3 py-3 text-left text-sm font-medium text-muted-foreground">
                      Subject
                    </th>
                    <th className="px-3 py-3 text-left text-sm font-medium text-muted-foreground">
                      Date
                    </th>
                    <th className="px-3 py-3 text-left text-sm font-medium text-muted-foreground">
                      From
                    </th>
                    <th className="px-3 py-3 text-left text-sm font-medium text-muted-foreground">
                      To
                    </th>
                    <th className="px-3 py-3 text-left text-sm font-medium text-muted-foreground">
                      Total
                    </th>
                    <th className="px-3 py-3 text-left text-sm font-medium text-muted-foreground">
                      Pass
                    </th>
                    <th className="px-3 py-3 text-left text-sm font-medium text-muted-foreground">
                      Topic shares
                    </th>
                    <th className="px-3 py-3 text-left text-sm font-medium text-muted-foreground">
                      Room / In-charge
                    </th>
                    <th className="px-3 py-3 text-right text-sm font-medium text-muted-foreground">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {papers.map((paper) => {
                    const template = Array.isArray(paper.breakupTemplate)
                      ? paper.breakupTemplate
                      : []
                    const shareSum = templateShareSum(template)
                    const hasTemplate = template.length > 0
                    const balanced = hasTemplate && shareSum === paper.maxMarks
                    const examDate = toDateInputValue(paper.examDate)
                    const fromTime = minutesToTime(paper.startTime)
                    const toTime = minutesToTime(paper.endTime)

                    return (
                      <tr key={paper.id} className="border-b transition-colors hover:bg-muted/50">
                        <td className="px-3 py-3">
                          <span className="font-medium">
                            {paper.sectionSubject?.subject?.subjectName ||
                              getSubjectName(paper.sectionSubjectId)}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <Input
                            type="date"
                            key={`${paper.id}-date-${examDate}`}
                            defaultValue={examDate}
                            min={toDateInputValue(schedule?.data?.startDate) || undefined}
                            max={toDateInputValue(schedule?.data?.endDate) || undefined}
                            onBlur={(e) => {
                              if (e.target.value !== examDate) {
                                handleUpdatePaper(paper.id, "examDate", e.target.value)
                              }
                            }}
                            className="h-8 w-36"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <Input
                            type="time"
                            key={`${paper.id}-from-${fromTime}`}
                            defaultValue={fromTime}
                            onBlur={(e) => {
                              if (e.target.value !== fromTime) {
                                handleUpdatePaper(paper.id, "startTime", e.target.value)
                              }
                            }}
                            className="h-8 w-28"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <Input
                            type="time"
                            key={`${paper.id}-to-${toTime}`}
                            defaultValue={toTime}
                            onBlur={(e) => {
                              if (e.target.value !== toTime) {
                                handleUpdatePaper(paper.id, "endTime", e.target.value)
                              }
                            }}
                            className="h-8 w-28"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <Input
                            type="number"
                            min={1}
                            defaultValue={paper.maxMarks?.toString() || "100"}
                            onBlur={(e) => {
                              const next = Number(e.target.value)
                              if (Number.isFinite(next) && next !== paper.maxMarks) {
                                handleUpdatePaper(paper.id, "maxMarks", next)
                              }
                            }}
                            className="h-8 w-20"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <Input
                            type="number"
                            min={0}
                            defaultValue={paper.passMarks?.toString() || "35"}
                            onBlur={(e) => {
                              const next = Number(e.target.value)
                              if (Number.isFinite(next) && next !== paper.passMarks) {
                                handleUpdatePaper(paper.id, "passMarks", next)
                              }
                            }}
                            className="h-8 w-20"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-col items-start gap-1.5">
                            {hasTemplate ? (
                              <Badge
                                variant={balanced ? "default" : "destructive"}
                                className={
                                  balanced
                                    ? "bg-emerald-600 text-[10px] hover:bg-emerald-600"
                                    : "text-[10px]"
                                }
                              >
                                {template.length} topics · {shareSum}/{paper.maxMarks}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] font-normal">
                                Total only
                              </Badge>
                            )}
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-xs"
                              onClick={() => setBreakupPaper(paper)}
                            >
                              <ListTree className="mr-1 h-3.5 w-3.5" />
                              {hasTemplate ? "Edit shares" : "Set topic shares"}
                            </Button>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-col gap-1.5">
                            <RoomSelectorDialog
                              selectedRoomId={paper.room || undefined}
                              onRoomSelect={(info) =>
                                handleUpdatePaper(paper.id, "room", info.roomId)
                              }
                              triggerLabel={paper.room ? "Change Room" : "Select Room"}
                            />
                            <Select
                              defaultValue={paper.inChargeId || ""}
                              onValueChange={(value) =>
                                handleUpdatePaper(paper.id, "inChargeId", value)
                              }
                            >
                              <SelectTrigger className="h-8 w-40">
                                <SelectValue placeholder="Select teacher" />
                              </SelectTrigger>
                              <SelectContent>
                                {(teachers || []).map((teacher: any) => (
                                  <SelectItem key={teacher.id} value={teacher.id}>
                                    {teacher.fullName}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeletePaper(paper.id)}
                            disabled={deletePaper.isPending}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {breakupPaper && (
        <PaperBreakupEditor
          open={!!breakupPaper}
          onOpenChange={(open) => {
            if (!open) setBreakupPaper(null)
          }}
          subjectName={
            breakupPaper.sectionSubject?.subject?.subjectName ||
            getSubjectName(breakupPaper.sectionSubjectId)
          }
          paperMaxMarks={breakupPaper.maxMarks}
          paperPassMarks={breakupPaper.passMarks}
          initialTemplate={breakupPaper.breakupTemplate}
          academicYearId={academicYearId}
          sectionId={sectionId || null}
          subjectId={
            breakupPaper.sectionSubject?.subject?.id ||
            breakupPaper.sectionSubject?.subjectId ||
            null
          }
          saving={updatePaper.isPending}
          onSave={handleSaveBreakup}
        />
      )}
    </motion.div>
  )
}
