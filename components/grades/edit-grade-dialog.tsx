"use client"

import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { motion } from "framer-motion"
import { Loader2, GraduationCap } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useUpdateGrade } from "@/hooks/use-grades"

interface GradeData {
  id: string
  tenantId: string
  courseId: string
  gradeName: string
  createdAt: string
  updatedAt: string
  course?: {
    courseName: string
  }
}

interface EditGradeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  grade: GradeData | null
  /** Parent course label when hierarchy is locked (default: true) */
  courseName?: string
  lockCourse?: boolean
}

export function EditGradeDialog({
  open,
  onOpenChange,
  grade,
  courseName,
  lockCourse = true,
}: EditGradeDialogProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<{ gradeName: string }>()
  const updateGrade = useUpdateGrade()

  useEffect(() => {
    if (grade && open) {
      reset({ gradeName: grade.gradeName })
    }
  }, [grade, open, reset])

  const onSubmit = async (data: { gradeName: string }) => {
    if (!grade) return
    try {
      // Parent course is not reparented in Phase 1 — only gradeName is updated
      await updateGrade.mutateAsync({
        id: grade.id,
        data: { gradeName: data.gradeName, courseId: grade.courseId },
      })
      reset()
      onOpenChange(false)
    } catch {
      // Error handled by mutation
    }
  }

  const handleClose = () => {
    reset()
    onOpenChange(false)
  }

  if (!grade) return null

  const parentLabel = courseName || grade.course?.courseName || "Course"

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10">
              <GraduationCap className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>Edit Grade</DialogTitle>
              <DialogDescription>Update grade information</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 pt-4">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="space-y-4"
          >
            {lockCourse && (
              <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
                <span className="text-muted-foreground">Course: </span>
                <span className="font-medium">{parentLabel}</span>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="gradeName">
                Grade Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="gradeName"
                placeholder="e.g., Class 10"
                maxLength={80} {...register("gradeName", { required: "Grade name is required", maxLength: { value: 80, message: "Grade name must be 80 characters or fewer" } })}
              />
              {errors.gradeName && <p className="text-sm text-destructive">{errors.gradeName.message}</p>}
            </div>
          </motion.div>

          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateGrade.isPending}>
              {updateGrade.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Update Grade
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
