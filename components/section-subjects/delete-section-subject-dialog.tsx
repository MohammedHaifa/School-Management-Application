"use client"

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Loader2, AlertTriangle } from "lucide-react"
import { useDeleteSectionSubject } from "@/hooks/use-section-subjects"
import type { SectionSubject } from "@/lib/api/section-subjects"

interface DeleteSectionSubjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Prefer group delete: all assignments for a section */
  assignments?: SectionSubject[] | null
  sectionName?: string
  gradeName?: string
  /** Called when deleting a whole group (parent handles Promise.all) */
  onConfirm?: () => void | Promise<void>
  /** @deprecated single assignment delete */
  sectionSubject?: SectionSubject | null
}

export function DeleteSectionSubjectDialog({
  open,
  onOpenChange,
  assignments,
  sectionName,
  gradeName,
  onConfirm,
  sectionSubject,
}: DeleteSectionSubjectDialogProps) {
  const deleteMutation = useDeleteSectionSubject()

  const list =
    assignments && assignments.length > 0
      ? assignments
      : sectionSubject
        ? [sectionSubject]
        : []

  const isGroup = list.length > 1 || Boolean(onConfirm && assignments)
  const displaySection = sectionName || list[0]?.section?.sectionName || "this section"
  const displayGrade = gradeName || list[0]?.section?.grade?.gradeName
  const subjectNames = list
    .map((a) => a.subject?.subjectName)
    .filter(Boolean)
    .join(", ")

  const handleDelete = async () => {
    if (onConfirm) {
      await onConfirm()
      return
    }
    if (!list[0]) return
    try {
      await deleteMutation.mutateAsync(list[0].id)
      onOpenChange(false)
    } catch {
      // Error handled by mutation
    }
  }

  if (list.length === 0) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
            <div>
              <DialogTitle>
                {isGroup ? "Remove all section subjects" : "Delete section subject"}
              </DialogTitle>
              <DialogDescription>
                {isGroup
                  ? `Remove all ${list.length} subject assignment(s) from ${displaySection}?`
                  : "Are you sure you want to remove this subject from this section?"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-1 rounded-md bg-muted/50 p-3">
          <p className="text-sm">
            <span className="font-medium">Section:</span> {displaySection}
          </p>
          {displayGrade && (
            <p className="text-sm">
              <span className="font-medium">Grade:</span> {displayGrade}
            </p>
          )}
          <p className="text-sm">
            <span className="font-medium">
              {isGroup ? "Subjects:" : "Subject:"}
            </span>{" "}
            {subjectNames || "—"}
          </p>
        </div>

        <p className="text-sm text-muted-foreground">
          This action cannot be undone. Related timetable entries, teacher assignments, and exam
          papers for these section-subjects may be affected.
        </p>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isGroup ? `Remove ${list.length} subjects` : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
