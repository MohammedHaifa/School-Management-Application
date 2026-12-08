"use client"
import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useUpdateTimetableStructure } from "@/hooks/use-timetable-structures"
import { Loader2, CalendarClock } from "lucide-react"
import type { TimetableStructure } from "@/lib/api/timetable-structures"

interface EditTimetableStructureDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  structure: TimetableStructure | null
}

interface FormData {
  name: string
  description: string
}

export function EditTimetableStructureDialog({ open, onOpenChange, structure }: EditTimetableStructureDialogProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<FormData>({
    defaultValues: {
      name: "",
      description: "",
    },
  })
  const updateStructure = useUpdateTimetableStructure()

  useEffect(() => {
    if (!open || !structure) return
    reset({
      name: structure.name ?? "",
      description: structure.description ?? "",
    })
  }, [open, structure, reset])

  const onSubmit = async (data: FormData) => {
    if (!structure) return
    try {
      await updateStructure.mutateAsync({
        id: structure.id,
        data: {
          name: data.name.trim(),
          description: data.description.trim() || null,
        },
      })
      onOpenChange(false)
    } catch {
      // Toast comes from the mutation
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10">
              <CalendarClock className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>Edit Timetable Structure</DialogTitle>
              <DialogDescription>
                {structure ? `Update structure: ${structure.name}` : "Update this timetable structure"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form key={structure?.id ?? "structure-edit"} onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label htmlFor="structure-name">
              Structure Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="structure-name"
              placeholder="e.g., Primary, Secondary, Pre-Primary"
              maxLength={80}
              {...register("name", { required: "Structure name is required", maxLength: { value: 80, message: "Name must be 80 characters or fewer" } })}
            />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="structure-description">Description</Label>
            <Textarea
              id="structure-description"
              placeholder="Optional description of this structure"
              {...register("description")}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateStructure.isPending || !structure}>
              {updateStructure.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Update Structure
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
