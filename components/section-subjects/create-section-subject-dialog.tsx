"use client"

import { useEffect } from "react"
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
import { useCreateSectionSubject } from "@/hooks/use-section-subjects"
import { useSubjects } from "@/hooks/use-subjects"

interface FormData {
  courseId: string
  gradeId: string
  sectionId: string
  subjectIds: string[]
  isElective: boolean
}

interface CreateSectionSubjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CreateSectionSubjectDialog({ open, onOpenChange }: CreateSectionSubjectDialogProps) {
  const createMutation = useCreateSectionSubject()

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
    setValue,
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

  // Reset when dialog opens/closes
  useEffect(() => {
    if (open) {
      reset({
        courseId: "",
        gradeId: "",
        sectionId: "",
        subjectIds: [],
        isElective: false,
      })
    }
  }, [open, reset])

  // Clear subjects when course changes (subject catalog is course-scoped)
  useEffect(() => {
    setValue("subjectIds", [])
  }, [courseId, setValue])

  const onSubmit = async (data: FormData) => {
    if (data.subjectIds.length === 0) return

    await createMutation.mutateAsync({
      sectionId: data.sectionId,
      subjectIds: data.subjectIds,
      isElective: data.isElective,
    })
    reset()
    onOpenChange(false)
  }

  // react-select menus are portaled to document.body; treat them as inside the dialog
  // so Radix does not dismiss / steal the option click.
  const isReactSelectPortalEvent = (event: Event) => {
    const target = event.target as HTMLElement | null
    return Boolean(
      target?.closest?.(".react-select__menu") ||
        target?.closest?.(".react-select__menu-portal") ||
        target?.closest?.(".react-select__option"),
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-[520px] overflow-visible"
        onPointerDownOutside={(e) => {
          if (isReactSelectPortalEvent(e.detail.originalEvent)) {
            e.preventDefault()
          }
        }}
        onInteractOutside={(e) => {
          if (isReactSelectPortalEvent(e.detail.originalEvent)) {
            e.preventDefault()
          }
        }}
        onWheel={(e) => {
          // Allow wheel events to reach the portaled multi-select menu
          const target = e.target as HTMLElement
          if (target.closest?.(".react-select__menu-list")) {
            e.stopPropagation()
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>Assign Subjects to Section</DialogTitle>
          <DialogDescription>
            Select a course, grade, and section, then choose one or more subjects to assign.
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
                Mark as elective subjects for this section
              </Label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Assign Subjects
              </Button>
            </DialogFooter>
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  )
}
