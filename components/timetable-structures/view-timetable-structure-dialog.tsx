"use client"

import { CalendarClock, Calendar, Clock, AlignLeft } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { format } from "date-fns"
import type { TimetableStructure } from "@/lib/api/timetable-structures"

interface ViewTimetableStructureDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  structure: TimetableStructure | null
}

function InfoItem({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Calendar
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-background">
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className="mt-0.5 break-words text-sm font-medium text-foreground">{value}</p>
      </div>
    </div>
  )
}

export function ViewTimetableStructureDialog({ open, onOpenChange, structure }: ViewTimetableStructureDialogProps) {
  const periodSummary = structure
    ? `${structure.periodCount} period${structure.periodCount !== 1 ? "s" : ""}${(structure.breakCount ?? 0) > 0
        ? ` · ${structure.breakCount} break${structure.breakCount !== 1 ? "s" : ""}`
        : ""}`
    : "—"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10">
              <CalendarClock className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>Timetable Structure Details</DialogTitle>
              <DialogDescription>View structure information</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {structure ? (
          <div className="space-y-4 pt-2">
            <div className="rounded-lg border bg-card p-4">
              <h3 className="text-lg font-semibold">{structure.name}</h3>
              <p className="text-sm text-muted-foreground">Timetable structure</p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <InfoItem icon={Clock} label="Periods" value={periodSummary} />
              <InfoItem
                icon={AlignLeft}
                label="Description"
                value={structure.description || "No description"}
              />
              <InfoItem
                icon={Calendar}
                label="Created At"
                value={format(new Date(structure.createdAt), "PPp")}
              />
              <InfoItem
                icon={Calendar}
                label="Last Updated"
                value={format(new Date(structure.updatedAt), "PPp")}
              />
            </div>
          </div>
        ) : null}

        <div className="flex justify-end pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
