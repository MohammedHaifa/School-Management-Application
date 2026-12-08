"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useForm, Controller, FormProvider } from "react-hook-form"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardContent } from "@/components/ui/card"
import { Loader2 } from "lucide-react"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { MultiSelect } from "@/components/ui/multi-select"
import type { MultiSelectOption } from "@/components/ui/multi-select"
import { useSubjects } from "@/hooks/use-subjects"
import { useGrade } from "@/hooks/use-grades"
import { useCreateSectionSubject, useSectionSubjects } from "@/hooks/use-section-subjects"
import { sectionSubjectsApi } from "@/lib/api/section-subjects"
import type { SectionSubject } from "@/lib/api/section-subjects"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "@/components/ui/sonner"

interface FormData {
  courseId: string
  gradeId: string
  sectionId: string
  subjectIds: string[]
  isElective: boolean
}

interface SectionSubjectFormProps {
  mode: "create" | "edit"
  /** Existing assignments for this section (edit mode only). */
  assignments?: SectionSubject[] | null
}

export function SectionSubjectForm({ mode, assignments }: SectionSubjectFormProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const createMutation = useCreateSectionSubject()
  const [saving, setSaving] = useState(false)
  const seededKey = useRef<string>("")

  const list = useMemo(() => (Array.isArray(assignments) ? assignments : []), [assignments])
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
    setValue,
  } = form

  const courseId = watch("courseId")
  const sectionId = watch("sectionId")
  const { data: subjectsData } = useSubjects(courseId || undefined)
  const { data: existingForSection } = useSectionSubjects(
    sectionId ? { sectionId } : undefined,
    { enabled: mode === "create" && !!sectionId },
  )

  const subjects: any[] = Array.isArray(subjectsData)
    ? subjectsData
    : (subjectsData as any)?.data || (subjectsData as any)?.rows || []

  const subjectOptions: MultiSelectOption[] = subjects.map((subject: any) => ({
    value: subject.id,
    label: subject.subjectName,
  }))

  // Seed the edit form once the section + course resolve (avoid clobbering edits).
  useEffect(() => {
    if (mode !== "edit") return
    if (!primary) {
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
  }, [mode, primary, list, resolvedCourseId, gradeId, reset])

  useEffect(() => {
    if (mode !== "create") return
    if (!sectionId) {
      setValue("subjectIds", [])
      return
    }
    const rows = Array.isArray(existingForSection) ? existingForSection : []
    setValue(
      "subjectIds",
      rows.map((row) => row.subjectId).filter(Boolean),
    )
  }, [mode, sectionId, existingForSection, setValue])

  const onSubmit = async (data: FormData) => {
    if (data.subjectIds.length === 0) return

    if (mode === "create") {
      await createMutation.mutateAsync({
        sectionId: data.sectionId,
        subjectIds: data.subjectIds,
        isElective: data.isElective,
      })
      router.push("/section-subjects")
      return
    }

    if (!primary) return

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
          sectionId: primary.sectionId,
          subjectIds: toAdd,
          isElective: data.isElective,
        })
      }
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
      router.push("/section-subjects")
    } catch (error: any) {
      toast.error(error?.message || "Failed to update section subjects")
    } finally {
      setSaving(false)
    }
  }

  if (mode === "edit" && !primary) {
    return (
      <Card>
        <CardContent className="flex min-h-[240px] flex-col items-center justify-center gap-3 pt-6">
          <p className="text-muted-foreground">No subjects are assigned to this section yet.</p>
          <Button variant="outline" onClick={() => router.push("/section-subjects")}>
            Back to Section Subjects
          </Button>
        </CardContent>
      </Card>
    )
  }

  const sectionLabel = primary?.section?.sectionName || "section"
  const gradeLabel = primary?.section?.grade?.gradeName || ""

  return (
    <Card>
      <CardContent className="pt-6">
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
              autoSelectFirst={mode === "create"}
              disabled={mode === "edit"}
            />
            {errors.courseId && (
              <p className="text-sm text-destructive">{errors.courseId.message as string}</p>
            )}
            {errors.gradeId && (
              <p className="text-sm text-destructive">{errors.gradeId.message as string}</p>
            )}
            {errors.sectionId && (
              <p className="text-sm text-destructive">{errors.sectionId.message as string}</p>
            )}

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
                    placeholder={
                      courseId ? "Select subjects..." : "Select a course first"
                    }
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
                    id="isElective"
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                  />
                )}
              />
              <Label htmlFor="isElective" className="cursor-pointer text-sm font-normal">
                {mode === "edit"
                  ? `Mark selected subjects as elective for ${gradeLabel ? `${gradeLabel} — ` : ""}${sectionLabel}`
                  : "Mark as elective subjects for this section"}
              </Label>
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <Button type="button" variant="outline" onClick={() => router.push("/section-subjects")}>
                Cancel
              </Button>
              <Button type="submit" disabled={mode === "create" ? createMutation.isPending : saving}>
                {(createMutation.isPending || saving) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {mode === "edit" ? "Save Changes" : "Assign Subjects"}
              </Button>
            </div>
          </form>
        </FormProvider>
      </CardContent>
    </Card>
  )
}