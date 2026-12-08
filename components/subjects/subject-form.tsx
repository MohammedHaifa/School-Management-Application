"use client"

import { useEffect } from "react"
import { useForm, Controller, type FieldErrors } from "react-hook-form"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { MultiSelect } from "@/components/ui/multi-select"
import { useCreateSubject, useUpdateSubject } from "@/hooks/use-subjects"
import { useCourses } from "@/hooks/use-courses"
import { useGrades } from "@/hooks/use-grades"
import { Loader2 } from "lucide-react"
import { showRequiredFieldsToast } from "@/lib/form-validation"
import type { Subject } from "@/lib/api/subjects"

interface FormData {
  subjectName: string
  courseId: string
  isCommon: boolean
  applicableGradeIds: string[]
}

interface SubjectFormProps {
  mode: "create" | "edit"
  subject?: Subject
  onSuccess: () => void
  onCancel: () => void
}

export function SubjectForm({ mode, subject, onSuccess, onCancel }: SubjectFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
    control,
    setValue,
    watch,
    reset,
  } = useForm<FormData>({
    defaultValues: {
      subjectName: subject?.subjectName || "",
      courseId: subject?.courseId || "",
      isCommon: subject?.isCommon || false,
      applicableGradeIds: subject?.applicableGradeIds || [],
    },
  })

  const createSubject = useCreateSubject()
  const updateSubject = useUpdateSubject()
  const { data: coursesData } = useCourses()

  const isCommon = watch("isCommon")
  const courseId = watch("courseId")
  const { data: gradesData } = useGrades(courseId || undefined)

  const courses = (coursesData as any)?.data?.rows || (coursesData as any)?.rows || []
  const grades: any[] = (gradesData as any)?.rows || (gradesData as any)?.data?.rows || []
  const gradeOptions = grades.map((g) => ({
    value: g.id,
    label: g.gradeName,
  }))

  useEffect(() => {
    if (mode === "edit" && subject) {
      reset({
        subjectName: subject.subjectName,
        courseId: subject.courseId,
        isCommon: subject.isCommon,
        applicableGradeIds: subject.applicableGradeIds || [],
      })
    }
  }, [mode, subject, reset])

  useEffect(() => {
    if (mode === "create") {
      setValue("applicableGradeIds", [])
    }
  }, [courseId, mode, setValue])

  useEffect(() => {
    if (isCommon) {
      setValue("applicableGradeIds", [])
    }
  }, [isCommon, setValue])

  const onSubmit = async (data: FormData) => {
    try {
      if (mode === "create") {
        await createSubject.mutateAsync({
          subjectName: data.subjectName,
          courseId: data.courseId,
          isCommon: data.isCommon,
          applicableGradeIds: data.isCommon ? [] : data.applicableGradeIds,
        })
      } else if (subject) {
        await updateSubject.mutateAsync({
          id: subject.id,
          data: {
            subjectId: subject.id,
            subjectName: data.subjectName,
            isCommon: data.isCommon,
            applicableGradeIds: data.isCommon ? [] : data.applicableGradeIds,
          },
        })
      }
      onSuccess()
    } catch {
      // Toast is handled by the mutation
    }
  }

  const onInvalid = (formErrors: FieldErrors<FormData>) => {
    showRequiredFieldsToast(formErrors, {
      subjectName: "Subject name",
      courseId: "Course",
      applicableGradeIds: "Applicable grades",
    })
  }

  const isPending = createSubject.isPending || updateSubject.isPending

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>{mode === "create" ? "Add New Subject" : "Edit Subject"}</CardTitle>
        <CardDescription>
          {mode === "create"
            ? "Create a new subject for your institution"
            : "Update subject information"}
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit(onSubmit, onInvalid)}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="subjectName">Subject Name *</Label>
            <Input
              id="subjectName"
              placeholder="e.g., Mathematics, Physics"
              maxLength={80}
              {...register("subjectName", {
                required: "Subject name is required",
                maxLength: { value: 80, message: "Subject name must be 80 characters or fewer" },
              })}
            />
            {errors.subjectName && <p className="text-sm text-destructive">{errors.subjectName.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="courseId">Course *</Label>
            <Controller
              name="courseId"
              control={control}
              rules={{ required: "Course is required" }}
              render={({ field }) => (
                <Select
                  onValueChange={field.onChange}
                  value={field.value}
                  disabled={mode === "edit"}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a course" />
                  </SelectTrigger>
                  <SelectContent>
                    {courses.map((course: { id: string; courseName: string }) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.courseName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.courseId && <p className="text-sm text-destructive">{errors.courseId.message}</p>}
          </div>

          <div className="flex items-center space-x-2">
            <Controller
              name="isCommon"
              control={control}
              render={({ field }) => (
                <Checkbox
                  id="isCommon"
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                />
              )}
            />
            <Label htmlFor="isCommon" className="text-sm font-normal cursor-pointer">
              Common subject (available across all grades)
            </Label>
          </div>

          {!isCommon && (
            <div className="space-y-2">
              <Label>Applicable grades *</Label>
              <Controller
                name="applicableGradeIds"
                control={control}
                rules={{
                  validate: (value) =>
                    (Array.isArray(value) && value.length > 0) || "Select at least one grade",
                }}
                render={({ field }) => (
                  <MultiSelect
                    options={gradeOptions}
                    selected={field.value || []}
                    onChange={field.onChange}
                    placeholder={
                      courseId ? "Select grades this subject applies to" : "Select a course first"
                    }
                    disabled={!courseId}
                  />
                )}
              />
              {errors.applicableGradeIds && (
                <p className="text-sm text-destructive">{errors.applicableGradeIds.message as string}</p>
              )}
              <p className="text-xs text-muted-foreground">
                Choose which grades under the selected course can use this subject.
              </p>
            </div>
          )}
        </CardContent>
        <CardFooter className="justify-end gap-3">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {mode === "create" ? "Create Subject" : "Update Subject"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
