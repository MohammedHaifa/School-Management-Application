"use client"

import type { MouseEvent } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useDeleteTeacher } from "@/hooks/use-teachers"
import type { Teacher } from "@/lib/api/teachers"
import { Loader2 } from "lucide-react"

interface DeleteTeacherDialogProps {
  teacher: Teacher | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void
}

export function DeleteTeacherDialog({
  teacher,
  open,
  onOpenChange,
  onDeleted,
}: DeleteTeacherDialogProps) {
  const deleteTeacher = useDeleteTeacher()

  const handleOpenChange = (next: boolean) => {
    // Keep dialog open while delete is in flight
    if (deleteTeacher.isPending) return
    onOpenChange(next)
  }

  const handleDelete = async (event: MouseEvent) => {
    event.preventDefault()
    if (!teacher || deleteTeacher.isPending) return

    try {
      await deleteTeacher.mutateAsync(teacher.id)
      onOpenChange(false)
      onDeleted?.()
    } catch {
      // Error toast handled by mutation; leave dialog open so user can retry/cancel
    }
  }

  if (!teacher) return null

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Staff Member</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete{" "}
            <span className="font-semibold">{teacher.fullName}</span>? This action cannot be undone
            and will also delete associated qualifications and employment history.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteTeacher.isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={deleteTeacher.isPending}
            className="bg-destructive text-white hover:bg-destructive/90"
          >
            {deleteTeacher.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Deleting...
              </>
            ) : (
              "Delete"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
