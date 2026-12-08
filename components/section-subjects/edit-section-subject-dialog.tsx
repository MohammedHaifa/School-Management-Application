"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useForm, Controller, FormProvider } from "react-hook-form"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Loader2 } from "lucide-react"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { MultiSelect } from "@/components/ui/multi-select"
import type { MultiSelectOption } from "@/components/ui/multi-select"
import { useQueryClient } from "@tanstack/react-query"
import { sectionSubjectsApi } from "@/lib/api/section-subjects"
import { useSubjects } from "@/hooks/use-subjects"
import { useGrade } from "@/hooks/use-grades"
import { toast } from "@/components/ui/sonner"
import type { SectionSubject } from "@/lib/api/section-subjects"

interface FormData {
  courseId: string
  gradeId: string
  sectionId: string
  subjectIds: string[]
  isElective: boolean
}

interface EditSectionSubjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * All assignments for one section (preferred — full multi-select edit parity with add).
   */
  assignments?: SectionSubject[] | null
  /**
   * @deprecated single assignment — still supported for one-row edit
   */
  sectionSubject?: SectionSubject | null
}

export function EditSectionSubjectDialog({
  open,
  onOpenChange,
  assignments,
  sectionSubject,
}: EditSectionSubjectDialogProps) {
  const queryClient = useQueryClient()
  const [saving, setSaving] = useState(false)

  const list = useMemo(() => {
    if (assignments && assignments.length > 0) return assignments
    if (sectionSubject) return [sectionSubject]
    return [] as SectionSubject[]
  }, [assignments, sectionSubject])

  const primary = list[0] || null
  const gradeId = primary?.section?.grade?.id || ""
  const { data: gradeData } = useGrade(gradeId)
  const resolvedCourseId =
    (gradeData as any)?.courseId || (gradeData as any)?.data?.courseId || ""

  const form = useForm<FormData>({
    defaultValues: {
      courseId: "",
      gradeId: "",
      sectionId: "",
      subjectIds: [],
      isElective: false,
    },
  })

  const {
    handleSubmit,
    formState: { errors },
    reset,
    control,
    watch,
  } = form

  const courseId = watch("courseId")
  const { data: subjectsData } = useSubjects(courseId || undefined)

  const subjects: any[] = Array.isArray(subjectsData)
    ? subjectsData
    : (subjectsData as any)?.data || (subjectsData as any)?.rows || []

  const subjectOptions: MultiSelectOption[] = subjects.map((subject: any) => ({
    value: subject.id,
    label: subject.subjectName,
  }))

  // Seed form when dialog opens / data arrives (avoid clobbering user edits on re-render)
  const seededKey = useRef<string>("")
  useEffect(() => {
    if (!open || !primary) {
      seededKey.current = ""
      return
    }
    const key = `${primary.sectionId}:${list.map((a) => a.id).join(",")}:${resolvedCourseId}`
    if (seededKey.current === key) return
    if (!resolvedCourseId && gradeId) return // wait for courseId

    seededKey.current = key
    const allElective = list.length > 0 && list.every((a) => a.isElective)
    reset({
      courseId: resolvedCourseId,
      gradeId: gradeId || "",
      sectionId: primary.sectionId,
      subjectIds: list.map((a) => a.subjectId),
      isElective: allElective,
    })
  }, [open, primary, list, resolvedCourseId, gradeId, reset])

  // Do NOT clear subjects on course change during edit — course is locked to the section's course

  const onSubmit = async (data: FormData) => {
    if (!primary || data.subjectIds.length === 0) return

    const existingBySubject = new Map(list.map((a) => [a.subjectId, a]))
    const selected = new Set(data.subjectIds)

    const toAdd = data.subjectIds.filter((id) => !existingBySubject.has(id))
    const toRemove = list.filter((a) => !selected.has(a.subjectId))
    const toKeep = list.filter((a) => selected.has(a.subjectId))

    setSaving(true)
    try {
      if (toRemove.length > 0) {
        await Promise.all(toRemove.map((a) => sectionSubjectsApi.delete(a.id)))
      }
      if (toAdd.length > 0) {
        await sectionSubjectsApi.create({
          sectionId: data.sectionId,
          subjectIds: toAdd,
          isElective: data.isElective,
        })
      }
      // Sync elective flag on subjects that remain
      await Promise.all(
        toKeep
          .filter((a) => a.isElective !== data.isElective)
          .map((a) =>
            sectionSubjectsApi.update(a.id, {
              isElective: data.isElective,
            }),
          ),
      )

      await queryClient.invalidateQueries({ queryKey: ["section-subjects"] })
      toast.success("Section subjects updated")
      onOpenChange(false)
    } catch (error: any) {
      toast.error(error?.message || "Failed to update section subjects")
    } finally {
      setSaving(false)
    }
  }

  const isReactSelectPortalEvent = (event: Event) => {
    const target = event.target as HTMLElement | null
    return Boolean(
      target?.closest?.(".react-select__menu") ||
        target?.closest?.(".react-select__menu-portal") ||
        target?.closest?.(".react-select__option"),
    )
  }

  if (!primary) return null

  const sectionLabel = primary.section?.sectionName || "section"
  const gradeLabel = primary.section?.grade?.gradeName || ""

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-[520px] overflow-visible"
        onPointerDownOutside={(e) => {
          if (isReactSelectPortalEvent(e.detail.originalEvent)) e.preventDefault()
        }}
        onInteractOutside={(e) => {
          if (isReactSelectPortalEvent(e.detail.originalEvent)) e.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle>Edit Section Subjects</DialogTitle>
          <DialogDescription>
            Update subjects for {gradeLabel ? `${gradeLabel} — ` : ""}
            {sectionLabel}. Uses the same subject multi-select as assign.
          </DialogDescription>
        </DialogHeader>

        <FormProvider {...form}>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <HierarchicalFilter
              filters={["courses", "grades", "sections"]}
              required={{
                courseId: true,
                gradeId: true,
                sectionId: true,
              }}
              labels={{
                courseId: "Course",
                gradeId: "Grade",
                sectionId: "Section",
              }}
              autoSelectFirst={false}
              disabled
            />

            <div className="space-y-2">
              <Label htmlFor="subjectIds">Subjects *</Label>
              <Controller
                name="subjectIds"
                control={control}
                rules={{ validate: (v) => v.length > 0 || "At least one subject is required" }}
                render={({ field }) => (
                  <MultiSelect
                    options={subjectOptions}
                    selected={field.value}
                    onChange={field.onChange}
                    placeholder={courseId ? "Select subjects..." : "Loading subjects..."}
                    emptyText="No subjects found for this course."
                    disabled={!courseId}
                  />
                )}
              />
              {errors.subjectIds && (
                <p className="text-sm text-destructive">{errors.subjectIds.message}</p>
              )}
            </div>

            <div className="flex items-center space-x-2">
              <Controller
                name="isElective"
                control={control}
                render={({ field }) => (
                  <Checkbox
                    id="edit-isElective"
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                  />
                )}
              />
              <Label htmlFor="edit-isElective" className="cursor-pointer text-sm font-normal">
                Mark selected subjects as elective for this section
              </Label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  )
}
