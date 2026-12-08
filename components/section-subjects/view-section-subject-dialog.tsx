"use client"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Pencil, Trash2, BookOpen } from "lucide-react"
import type { SectionSubject } from "@/lib/api/section-subjects"

interface ViewSectionSubjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** All assignments for one section (grouped view) */
  assignments: SectionSubject[] | null
  sectionName?: string
  gradeName?: string
  onEditAssignment?: (assignment: SectionSubject) => void
  onDeleteAssignment?: (assignment: SectionSubject) => void | Promise<void>
  /** @deprecated single-row view — prefer assignments */
  sectionSubject?: SectionSubject | null
}

export function ViewSectionSubjectDialog({
  open,
  onOpenChange,
  assignments,
  sectionName,
  gradeName,
  onEditAssignment,
  onDeleteAssignment,
  sectionSubject,
}: ViewSectionSubjectDialogProps) {
  const list =
    assignments && assignments.length > 0
      ? assignments
      : sectionSubject
        ? [sectionSubject]
        : []

  if (list.length === 0) return null

  const displaySection = sectionName || list[0]?.section?.sectionName || "—"
  const displayGrade = gradeName || list[0]?.section?.grade?.gradeName || "—"
  const coreCount = list.filter((a) => !a.isElective).length
  const electiveCount = list.filter((a) => a.isElective).length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Section subjects</DialogTitle>
          <DialogDescription>
            All subjects assigned to this section.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 rounded-lg border border-border/60 bg-muted/30 p-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Section</p>
              <p className="text-sm font-semibold">{displaySection}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Grade</p>
              <p className="text-sm font-semibold">{displayGrade}</p>
            </div>
            <div className="col-span-2 flex flex-wrap gap-1.5">
              <Badge variant="outline" className="text-xs">
                {list.length} subject{list.length === 1 ? "" : "s"}
              </Badge>
              {coreCount > 0 && (
                <Badge variant="default" className="text-xs">
                  {coreCount} core
                </Badge>
              )}
              {electiveCount > 0 && (
                <Badge variant="secondary" className="text-xs">
                  {electiveCount} elective
                </Badge>
              )}
            </div>
          </div>

          <Separator />

          <div className="max-h-[320px] space-y-2 overflow-y-auto pr-1">
            {list.map((assignment) => (
              <div
                key={assignment.id}
                className="flex items-center gap-3 rounded-lg border border-border/60 bg-background px-3 py-2.5"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500/20 to-amber-500/10">
                  <BookOpen className="h-4 w-4 text-amber-600" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {assignment.subject?.subjectName || "—"}
                  </p>
                  <Badge
                    variant={assignment.isElective ? "secondary" : "default"}
                    className="mt-1 text-[10px]"
                  >
                    {assignment.isElective ? "Elective" : "Core"}
                  </Badge>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {onEditAssignment && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => onEditAssignment(assignment)}
                      title="Edit subjects"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  {onDeleteAssignment && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => onDeleteAssignment(assignment)}
                      title="Remove subject"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
