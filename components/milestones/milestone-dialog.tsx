"use client"

import { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  useSyllabusOptionsForMilestone,
  useUpsertMilestone,
} from "@/hooks/use-milestones"
import { SyllabusCoveragePicker } from "@/components/syllabus/syllabus-coverage-picker"
import type {
  AcademicWeek,
  SubjectMilestone,
} from "@/lib/api/milestones"
import { Loader2 } from "lucide-react"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  academicYearId: string
  sectionId: string
  subjectId: string
  weeks: AcademicWeek[]
  defaultWeekNumber?: number
  milestone?: SubjectMilestone | null
}

export function MilestoneDialog({
  open,
  onOpenChange,
  academicYearId,
  sectionId,
  subjectId,
  weeks,
  defaultWeekNumber,
  milestone,
}: Props) {
  const upsert = useUpsertMilestone()
  const { data: options, isLoading: optionsLoading } = useSyllabusOptionsForMilestone(
    open && academicYearId && sectionId && subjectId
      ? { academicYearId, sectionId, subjectId }
      : null
  )

  const [weekNumber, setWeekNumber] = useState(1)
  const [title, setTitle] = useState("")
  const [notes, setNotes] = useState("")
  const [unitIds, setUnitIds] = useState<string[]>([])
  const [topicIds, setTopicIds] = useState<string[]>([])

  useEffect(() => {
    if (!open) return
    if (milestone) {
      setWeekNumber(milestone.weekNumber)
      setTitle(milestone.title)
      setNotes(milestone.notes || "")
      setUnitIds(milestone.unitIds || [])
      setTopicIds(milestone.topicIds || [])
    } else {
      setWeekNumber(defaultWeekNumber || weeks[0]?.weekNumber || 1)
      setTitle("")
      setNotes("")
      setUnitIds([])
      setTopicIds([])
    }
  }, [open, milestone, defaultWeekNumber, weeks])

  const canSubmit = !!title.trim() && !!academicYearId && !!sectionId && !!subjectId

  const save = async () => {
    if (!canSubmit) return
    try {
      await upsert.mutateAsync({
        academicYearId,
        sectionId,
        subjectId,
        weekNumber,
        title: title.trim(),
        notes: notes.trim() || null,
        unitIds,
        topicIds,
      })
      onOpenChange(false)
    } catch {
      // toast in hook
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {milestone ? "Edit weekly milestone" : "Add weekly milestone"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <p className="text-xs text-muted-foreground rounded-md border-l-2 border-primary/50 bg-muted/30 px-3 py-2">
            Multi-select whole units and/or individual topics from this subject’s syllabus.
            Links are optional — free-text title is enough.
          </p>

          <div className="space-y-2">
            <Label>Week</Label>
            <Select
              value={String(weekNumber)}
              onValueChange={(v) => setWeekNumber(Number(v))}
              disabled={!!milestone}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {weeks.map((w) => (
                  <SelectItem key={w.weekNumber} value={String(w.weekNumber)}>
                    Week {w.weekNumber} ({w.startDate} – {w.endDate})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Title</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Finish linear equations (topics 4–6)"
            />
          </div>

          <div className="space-y-2">
            <Label>Notes (optional)</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="HOD notes / assessment prep…"
            />
          </div>

          <div className="space-y-2">
            <Label>Link syllabus content (multi-select)</Label>
            <SyllabusCoveragePicker
              options={options}
              loading={optionsLoading}
              unitIds={unitIds}
              topicIds={topicIds}
              onChange={({ unitIds: nextUnits, topicIds: nextTopics }) => {
                setUnitIds(nextUnits)
                setTopicIds(nextTopics)
              }}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!canSubmit || upsert.isPending} onClick={save}>
            {upsert.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save milestone
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
