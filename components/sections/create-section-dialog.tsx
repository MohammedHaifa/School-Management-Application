"use client"

import { useEffect } from "react"
import { useForm, FormProvider, type FieldErrors } from "react-hook-form"
import { Loader2, Users } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { useCreateSection } from "@/hooks/use-sections"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { RoomSelector } from "@/components/shared/room-selector"
import { TeacherSelector } from "@/components/shared/teacher-selector"
import { showRequiredFieldsToast } from "@/lib/form-validation"

interface CreateSectionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** When set from course hierarchy, grade (and course) are fixed */
  gradeId?: string
  gradeName?: string
  courseId?: string
  courseName?: string
  lockHierarchy?: boolean
}

interface FormData {
  sectionName: string
  courseId: string
  gradeId: string
  roomId: string
  sectionInChargeId: string
}

export function CreateSectionDialog({
  open,
  onOpenChange,
  gradeId: lockedGradeId,
  gradeName: lockedGradeName,
  courseId: lockedCourseId,
  courseName: lockedCourseName,
  lockHierarchy = false,
}: CreateSectionDialogProps) {
  const methods = useForm<FormData>({
    defaultValues: {
      sectionName: "",
      courseId: lockedCourseId || "",
      gradeId: lockedGradeId || "",
      roomId: "",
      sectionInChargeId: "",
    },
  })

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
  } = methods

  const createSection = useCreateSection()

  useEffect(() => {
    if (open) {
      if (lockedCourseId) setValue("courseId", lockedCourseId)
      if (lockedGradeId) setValue("gradeId", lockedGradeId)
    }
  }, [open, lockedCourseId, lockedGradeId, setValue])

  useEffect(() => {
    if (!open) {
      reset({
        sectionName: "",
        courseId: lockedCourseId || "",
        gradeId: lockedGradeId || "",
        roomId: "",
        sectionInChargeId: "",
      })
    }
  }, [open, lockedCourseId, lockedGradeId, reset])

  const onSubmit = async (data: FormData) => {
    const gradeId = lockHierarchy && lockedGradeId ? lockedGradeId : data.gradeId
    await createSection.mutateAsync({
      sectionName: data.sectionName,
      gradeId,
      roomId: data.roomId || undefined,
      sectionInChargeId: data.sectionInChargeId || undefined,
    })
    reset({
      sectionName: "",
      courseId: lockedCourseId || "",
      gradeId: lockedGradeId || "",
      roomId: "",
      sectionInChargeId: "",
    })
    onOpenChange(false)
  }

  const onInvalid = (formErrors: FieldErrors<FormData>) => {
    showRequiredFieldsToast(formErrors, {
      sectionName: "Section name",
      courseId: "Course",
      gradeId: "Grade",
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Users className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>Create Section</DialogTitle>
              <DialogDescription>
                {lockHierarchy && lockedGradeName
                  ? `Add a section under ${lockedGradeName}`
                  : "Add a new section to your institute"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <FormProvider {...methods}>
          <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6" noValidate>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="sectionName">
                  Section Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="sectionName"
                  placeholder="e.g., Section A"
                  maxLength={80}
                  {...register("sectionName", {
                    required: "Section name is required",
                    maxLength: { value: 80, message: "Section name must be 80 characters or fewer" },
                  })}
                />
                {errors.sectionName && (
                  <p className="text-sm text-destructive">{errors.sectionName.message}</p>
                )}
              </div>

              {lockHierarchy ? (
                <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
                  <span className="text-muted-foreground">Under: </span>
                  <span className="font-medium">
                    {[lockedCourseName, lockedGradeName].filter(Boolean).join(" › ") ||
                      "Selected grade"}
                  </span>
                </div>
              ) : (
                <div className="space-y-2">
                  <HierarchicalFilter
                    filters={["courses", "grades"]}
                    required={{ courseId: true, gradeId: true }}
                    labels={{
                      courseId: "Course",
                      gradeId: "Grade",
                    }}
                  />
                  {errors.gradeId && (
                    <p className="text-sm text-destructive">{errors.gradeId.message}</p>
                  )}
                </div>
              )}

              <Separator />

              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-3">
                  Section In-Charge (Optional)
                </h4>
                <TeacherSelector fieldName="sectionInChargeId" />
              </div>

              <Separator />

              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-3">
                  Classroom Assignment (Optional)
                </h4>
                <RoomSelector fieldName="roomId" />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={createSection.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createSection.isPending}>
                {createSection.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Section
              </Button>
            </DialogFooter>
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  )
}
