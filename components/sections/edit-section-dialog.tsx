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
import { useUpdateSection } from "@/hooks/use-sections"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { RoomSelector } from "@/components/shared/room-selector"
import { TeacherSelector } from "@/components/shared/teacher-selector"
import type { Section } from "@/lib/api/sections"
import { showRequiredFieldsToast } from "@/lib/form-validation"

interface EditSectionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  section: Section | null
  /** Parent labels when hierarchy is locked (default true) */
  courseName?: string
  gradeName?: string
  lockHierarchy?: boolean
}

interface FormData {
  sectionName: string
  courseId: string
  gradeId: string
  roomId: string
  sectionInChargeId: string
}

export function EditSectionDialog({
  open,
  onOpenChange,
  section,
  courseName,
  gradeName,
  lockHierarchy = true,
}: EditSectionDialogProps) {
  const form = useForm<FormData>()
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = form

  const updateSection = useUpdateSection()

  useEffect(() => {
    if (section && open) {
      reset({
        sectionName: section.sectionName,
        courseId: section.grade?.courseId || "",
        gradeId: section.gradeId,
        roomId: section.roomId ?? "",
        sectionInChargeId: section.sectionInChargeId ?? "",
      })
    }
  }, [section, open, reset])

  const onSubmit = async (data: FormData) => {
    if (!section) return

    // When hierarchy locked, keep original gradeId (no reparent in Phase 1)
    const gradeId = lockHierarchy ? section.gradeId : data.gradeId

    await updateSection.mutateAsync({
      id: section.id,
      data: {
        sectionId: section.id,
        sectionName: data.sectionName,
        gradeId,
        roomId: data.roomId || undefined,
        sectionInChargeId: data.sectionInChargeId || undefined,
      },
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

  if (!section) return null

  const breadcrumb = [
    courseName || section.grade?.courseId ? courseName : null,
    gradeName || section.grade?.gradeName,
  ]
    .filter(Boolean)
    .join(" › ")

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Users className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>Edit Section</DialogTitle>
              <DialogDescription>Update section information</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <FormProvider {...form}>
          <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6" noValidate>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="sectionName">
                  Section Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="sectionName"
                  placeholder="e.g., Section A"
                  maxLength={80} {...register("sectionName", { required: "Section name is required", maxLength: { value: 80, message: "Section name must be 80 characters or fewer" } })}
                />
                {errors.sectionName && (
                  <p className="text-sm text-destructive">{errors.sectionName.message}</p>
                )}
              </div>

              {lockHierarchy ? (
                <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
                  <span className="text-muted-foreground">Under: </span>
                  <span className="font-medium">
                    {breadcrumb || section.grade?.gradeName || "Current grade"}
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
                <TeacherSelector
                  fieldName="sectionInChargeId"
                  initialTeacherId={section.sectionInChargeId ?? undefined}
                />
              </div>

              <Separator />

              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-3">
                  Classroom Assignment (Optional)
                </h4>
                <RoomSelector fieldName="roomId" initialRoomId={section.roomId ?? undefined} />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={updateSection.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updateSection.isPending}>
                {updateSection.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Update Section
              </Button>
            </DialogFooter>
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  )
}
