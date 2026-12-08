"use client"

import type { ReactNode } from "react"
import { Calendar, Clock, Layers, Hash } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { format } from "date-fns"
import { minutesToTime, PERIOD_TYPE_LABELS } from "@/lib/api/timetable-periods"
import type { TimetablePeriod } from "@/lib/api/timetable-periods"

interface ViewTimetablePeriodDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  period: TimetablePeriod | null
}

function InfoItem({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Calendar
  label: string
  value: ReactNode
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-background">
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <div className="mt-0.5 text-sm font-medium text-foreground">{value}</div>
      </div>
    </div>
  )
}

export function ViewTimetablePeriodDialog({ open, onOpenChange, period }: ViewTimetablePeriodDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10">
              <Clock className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>Timetable Period Details</DialogTitle>
              <DialogDescription>View period information</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {period ? (
          <div className="space-y-4 pt-2">
            <div className="rounded-lg border bg-card p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">{period.name}</h3>
                  <p className="text-sm text-muted-foreground">
                    {minutesToTime(period.startTime)} – {minutesToTime(period.endTime)}
                  </p>
                </div>
                <Badge>{PERIOD_TYPE_LABELS[period.type] || period.type}</Badge>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <InfoItem icon={Layers} label="Structure" value={period.structure?.name || "N/A"} />
              <InfoItem icon={Hash} label="Sort Order" value={String(period.sortOrder)} />
              <InfoItem icon={Clock} label="Start Time" value={minutesToTime(period.startTime)} />
              <InfoItem icon={Clock} label="End Time" value={minutesToTime(period.endTime)} />
              <InfoItem
                icon={Calendar}
                label="Created At"
                value={format(new Date(period.createdAt), "PPp")}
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
