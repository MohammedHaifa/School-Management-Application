"use client"

import { useState, useEffect, useMemo } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useSection } from "@/hooks/use-sections"
import { useTeacherAssignments } from "@/hooks/use-teacher-assignments"
import { useTimetablePeriods } from "@/hooks/use-timetable-periods"
import {
  useCreateTimetableEntry,
  useUpdateTimetableEntry,
  useDeleteTimetableEntry,
} from "@/hooks/use-timetable-entries"
import { DAYS_OF_WEEK, PERIOD_TYPE_LABELS } from "@/lib/api/timetable-periods"
import { toast } from "@/components/ui/sonner"
import type { TimetableEntry } from "@/lib/api/timetable-entries"
import { Badge } from "@/components/ui/badge"
import { Loader2, Trash2 } from "lucide-react"

const formSchema = z.object({
  subjectId: z.string().min(1, "Subject is required"),
  teacherAssignmentId: z.string().optional(),
})

type FormData = z.infer<typeof formSchema>

interface CreateTimetableEntryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  entry?: TimetableEntry | null
  defaultSectionId?: string
  defaultAcademicYearId?: string
  defaultPeriodId?: string
  defaultDayOfWeek?: number
  periods?: any[]
}

export function CreateTimetableEntryDialog({
  open,
  onOpenChange,
  entry,
  defaultSectionId,
  defaultAcademicYearId,
  defaultPeriodId,
  defaultDayOfWeek,
  periods: periodsFromParent,
}: CreateTimetableEntryDialogProps) {
  const isEditing = !!entry
  const createEntry = useCreateTimetableEntry()
  const updateEntry = useUpdateTimetableEntry()
  const deleteEntry = useDeleteTimetableEntry()

  // Fetch the section data to get its sectionSubjects
  const { data: sectionData } = useSection(defaultSectionId || "")
  const { data: teacherAssignmentsData } = useTeacherAssignments()
  const { data: periodsData } = useTimetablePeriods()

  // Extract sectionSubjects from the section data
  const sectionSubjects: any[] = useMemo(() => {
    if (!sectionData) return []
    const data = sectionData as any
    return data?.data?.sectionSubjects || data?.sectionSubjects || []
  }, [sectionData])

  const teacherAssignments: any[] = (teacherAssignmentsData as any[]) || []
  const periods: any[] =
    (periodsFromParent && periodsFromParent.length > 0
      ? periodsFromParent
      : (periodsData as any[])) || []

  const [selectedSubjectId, setSelectedSubjectId] = useState("")

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      subjectId: "",
      teacherAssignmentId: "",
    },
  })

  // Find the selected period to determine its type
  const selectedPeriod = useMemo(() => {
    const periodId = entry?.periodId || defaultPeriodId || ""
    return periods.find((p: any) => p.id === periodId)
  }, [periods, entry, defaultPeriodId])

  // Treat missing type as class so edit/delete still work if periods haven't loaded.
  const isClassType = !selectedPeriod?.type || selectedPeriod.type === "class"

  // Get the day label for display
  const dayLabel = useMemo(() => {
    const day = entry?.dayOfWeek ?? defaultDayOfWeek ?? -1
    const found = DAYS_OF_WEEK.find((d) => d.value === day)
    return found?.label || ""
  }, [entry, defaultDayOfWeek])

  // Populate form when editing — wait until option lists exist so Radix Select binds.
  useEffect(() => {
    if (!open) return
    if (entry) {
      const subjectId =
        entry.sectionSubject?.subject?.id ||
        sectionSubjects.find((ss: any) => ss.id === entry.sectionSubjectId || ss.id === entry.sectionSubject?.id)
          ?.subject?.id ||
        sectionSubjects.find((ss: any) => ss.id === entry.sectionSubjectId || ss.id === entry.sectionSubject?.id)
          ?.subjectId ||
        ""
      const teacherId = entry.teacherAssignmentId || entry.teacherAssignment?.id || "none"
      form.reset({
        subjectId,
        teacherAssignmentId: teacherId,
      })
      setSelectedSubjectId(subjectId)
    } else {
      form.reset({
        subjectId: "",
        teacherAssignmentId: "none",
      })
      setSelectedSubjectId("")
    }
  }, [entry, form, open, sectionSubjects.length, teacherAssignments.length])

  // Filter teacher assignments by selected section and subject
  const filteredTeacherAssignments = useMemo(() => {
    const base =
      defaultSectionId && selectedSubjectId
        ? teacherAssignments.filter(
            (ta: any) =>
              ta.sectionSubject?.section?.id === defaultSectionId &&
              ta.sectionSubject?.subject?.id === selectedSubjectId,
          )
        : teacherAssignments
    const currentId = entry?.teacherAssignmentId || entry?.teacherAssignment?.id
    if (currentId && !base.some((ta: any) => ta.id === currentId) && entry?.teacherAssignment) {
      return [entry.teacherAssignment, ...base]
    }
    return base
  }, [defaultSectionId, selectedSubjectId, teacherAssignments, entry])

  const onSubmit = async (data: FormData) => {
    try {
      const periodId = entry?.periodId || defaultPeriodId || ""
      const dayOfWeek = entry?.dayOfWeek ?? defaultDayOfWeek ?? 0
      const academicYearId = entry?.academicYearId || defaultAcademicYearId || ""

      if (!periodId || !academicYearId || !defaultSectionId) {
        toast.error("Missing required context (period, academic year, or section)")
        return
      }

      const payload: any = {
        academicYearId,
        dayOfWeek,
        periodId,
        sectionSubjectId: "",
        teacherAssignmentId: data.teacherAssignmentId === "none" ? null : data.teacherAssignmentId || null,
      }

      // Find the sectionSubjectId from the section's sectionSubjects
      const sectionSubject = sectionSubjects.find(
        (ss: any) => ss.subject?.id === data.subjectId || ss.subjectId === data.subjectId
      )

      if (sectionSubject) {
        payload.sectionSubjectId = sectionSubject.id
      } else {
        // Fallback: try to find from teacher assignments
        const assignment = teacherAssignments.find(
          (ta: any) =>
            ta.sectionSubject?.section?.id === defaultSectionId &&
            ta.sectionSubject?.subject?.id === data.subjectId
        )
        if (assignment?.sectionSubjectId) {
          payload.sectionSubjectId = assignment.sectionSubjectId
        } else {
          toast.error("No section-subject mapping found for this section and subject combination")
          return
        }
      }

      if (isEditing && entry) {
        await updateEntry.mutateAsync({ id: entry.id, data: payload })
        toast.success("Timetable entry updated successfully")
      } else {
        await createEntry.mutateAsync(payload)
        toast.success("Timetable entry created successfully")
      }
      onOpenChange(false)
    } catch (error: any) {
      toast.error(error.message || "Failed to save timetable entry")
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Timetable Entry" : "Add Timetable Entry"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the subject or teacher for this period"
              : "Assign a subject and teacher to this period"}
          </DialogDescription>
        </DialogHeader>

        {/* Context summary */}
        <div className="rounded-lg border bg-muted/30 p-3 space-y-1 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Day:</span>
            <span className="font-medium">{dayLabel}</span>
          </div>
          {selectedPeriod && (
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Period:</span>
              <span className="font-medium">{selectedPeriod.name}</span>
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-auto">
                {PERIOD_TYPE_LABELS[selectedPeriod.type as keyof typeof PERIOD_TYPE_LABELS] || selectedPeriod.type}
              </Badge>
            </div>
          )}
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {isClassType ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="subjectId">Subject</Label>
                <Select
                  value={
                    selectedSubjectId &&
                    sectionSubjects.some(
                      (ss: any) => (ss.subject?.id || ss.subjectId) === selectedSubjectId,
                    )
                      ? selectedSubjectId
                      : undefined
                  }
                  onValueChange={(v) => {
                    setSelectedSubjectId(v)
                    form.setValue("subjectId", v, { shouldValidate: true })
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {sectionSubjects.length === 0 ? (
                      <SelectItem value="__no_subjects__" disabled>
                        No subjects assigned to this section
                      </SelectItem>
                    ) : (
                      sectionSubjects.map((ss: any) => (
                        <SelectItem key={ss.id} value={ss.subject?.id || ss.subjectId}>
                          {ss.subject?.subjectName || "Unknown Subject"}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {form.formState.errors.subjectId && (
                  <p className="text-sm text-destructive">{form.formState.errors.subjectId.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="teacherAssignmentId">Teacher (Optional)</Label>
                <Select
                  value={form.watch("teacherAssignmentId") || "none"}
                  onValueChange={(v) => form.setValue("teacherAssignmentId", v, { shouldValidate: true })}
                  disabled={!selectedSubjectId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={
                      !selectedSubjectId
                        ? "Select subject first"
                        : "Select teacher (optional)"
                    } />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No teacher assigned</SelectItem>
                    {filteredTeacherAssignments.map((ta: any) => (
                      <SelectItem key={ta.id} value={ta.id}>
                        {ta.teacher?.fullName || "Unknown Teacher"}
                        {ta.role ? ` (${ta.role})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
              This is a <strong>{PERIOD_TYPE_LABELS[selectedPeriod?.type as keyof typeof PERIOD_TYPE_LABELS] || selectedPeriod?.type}</strong> period.
              No subject or teacher assignment needed.
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            <div>
              {isEditing && entry && (
                <Button
                  type="button"
                  variant="destructive"
                  disabled={deleteEntry.isPending || createEntry.isPending || updateEntry.isPending}
                  onClick={async () => {
                    try {
                      await deleteEntry.mutateAsync(entry.id)
                      onOpenChange(false)
                    } catch {
                      // toast from mutation
                    }
                  }}
                >
                  {deleteEntry.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="mr-2 h-4 w-4" />
                  )}
                  Delete
                </Button>
              )}
            </div>
            <div className="flex gap-3">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {isClassType ? "Cancel" : "Close"}
              </Button>
              {isClassType && (
                <Button
                  type="submit"
                  disabled={
                    createEntry.isPending || updateEntry.isPending || deleteEntry.isPending
                  }
                >
                  {isEditing ? "Update" : "Create"}
                </Button>
              )}
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
