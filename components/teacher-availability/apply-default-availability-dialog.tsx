"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Loader2 } from "lucide-react"
import { useTeachingStaff } from "@/hooks/use-teachers"
import { useApplyAvailabilityToMany } from "@/hooks/use-teacher-availability"
import type { Teacher } from "@/lib/api/teachers"

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const

// 6:00–18:00 in 30-minute steps (matches weekly planner)
const TIME_OPTIONS: { label: string; value: number }[] = []
for (let h = 6; h <= 18; h++) {
  for (let m = 0; m < 60; m += 30) {
    if (h === 18 && m > 0) break
    const label = `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`
    TIME_OPTIONS.push({ label, value: h * 60 + m })
  }
}

/** School default: weekdays 09:00–16:00 */
export const DEFAULT_AVAILABILITY_START = 9 * 60
export const DEFAULT_AVAILABILITY_END = 16 * 60
export const DEFAULT_AVAILABILITY_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const

export function buildDefaultSlots(
  startTime: number,
  endTime: number,
  days: readonly string[] = DEFAULT_AVAILABILITY_DAYS,
) {
  return days.map((dayOfWeek) => ({
    dayOfWeek,
    startTime,
    endTime,
    isAvailable: true,
  }))
}

function normalizeTeachers(raw: unknown): Teacher[] {
  if (Array.isArray(raw)) return raw as Teacher[]
  if (raw && typeof raw === "object") {
    const payload = raw as { rows?: Teacher[]; data?: Teacher[] | { rows?: Teacher[] } }
    if (Array.isArray(payload.rows)) return payload.rows
    if (Array.isArray(payload.data)) return payload.data
    if (payload.data && Array.isArray(payload.data.rows)) return payload.data.rows
  }
  return []
}

interface ApplyDefaultAvailabilityDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Pre-select teachers when opened from a filtered list */
  initialTeacherIds?: string[]
}

export function ApplyDefaultAvailabilityDialog({
  open,
  onOpenChange,
  initialTeacherIds,
}: ApplyDefaultAvailabilityDialogProps) {
  const { data: teachersData, isLoading: teachersLoading } = useTeachingStaff()
  const applyMutation = useApplyAvailabilityToMany()

  const [selectedTeacherIds, setSelectedTeacherIds] = useState<string[]>([])
  const [teacherSearch, setTeacherSearch] = useState("")
  const [startTime, setStartTime] = useState(DEFAULT_AVAILABILITY_START)
  const [endTime, setEndTime] = useState(DEFAULT_AVAILABILITY_END)
  const [selectedDays, setSelectedDays] = useState<string[]>([...DEFAULT_AVAILABILITY_DAYS])
  const [skipExisting, setSkipExisting] = useState(false)
  const wasOpen = useRef(false)

  const teachers = useMemo(() => normalizeTeachers(teachersData), [teachersData])

  // Reset only when the dialog opens, not on every parent re-render
  useEffect(() => {
    if (open && !wasOpen.current) {
      setSelectedTeacherIds(initialTeacherIds?.length ? [...initialTeacherIds] : [])
      setTeacherSearch("")
      setStartTime(DEFAULT_AVAILABILITY_START)
      setEndTime(DEFAULT_AVAILABILITY_END)
      setSelectedDays([...DEFAULT_AVAILABILITY_DAYS])
      setSkipExisting(false)
    }
    wasOpen.current = open
  }, [open, initialTeacherIds])

  const filteredTeachers = useMemo(() => {
    const q = teacherSearch.trim().toLowerCase()
    if (!q) return teachers
    return teachers.filter(
      (t) =>
        t.fullName.toLowerCase().includes(q) ||
        (t.employeeCode && t.employeeCode.toLowerCase().includes(q)),
    )
  }, [teachers, teacherSearch])

  const allFilteredSelected =
    filteredTeachers.length > 0 && filteredTeachers.every((t) => selectedTeacherIds.includes(t.id))

  const toggleTeacher = (id: string, checked: boolean) => {
    setSelectedTeacherIds((prev) => {
      if (checked) return prev.includes(id) ? prev : [...prev, id]
      return prev.filter((x) => x !== id)
    })
  }

  const toggleAllFiltered = (checked: boolean) => {
    setSelectedTeacherIds((prev) => {
      const filteredIds = filteredTeachers.map((t) => t.id)
      if (checked) return [...new Set([...prev, ...filteredIds])]
      return prev.filter((id) => !filteredIds.includes(id))
    })
  }

  const endOptions = TIME_OPTIONS.filter((t) => t.value > startTime)

  const toggleDay = (day: string, checked: boolean) => {
    setSelectedDays((prev) => {
      if (checked) return DAYS.filter((d) => prev.includes(d) || d === day)
      return prev.filter((d) => d !== day)
    })
  }

  const handleApply = async () => {
    if (selectedTeacherIds.length === 0) return
    if (selectedDays.length === 0) return
    if (startTime >= endTime) return

    try {
      await applyMutation.mutateAsync({
        teacherIds: selectedTeacherIds,
        slots: buildDefaultSlots(startTime, endTime, selectedDays),
        mode: skipExisting ? "skipExisting" : "replace",
      })
      onOpenChange(false)
    } catch {
      // toast handled by mutation
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Apply default availability</DialogTitle>
          <DialogDescription>
            Set a shared daily window (default 09:00–16:00, Mon–Fri) and copy it to selected teachers.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label>Teachers *</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => toggleAllFiltered(!allFilteredSelected)}
                disabled={teachersLoading || filteredTeachers.length === 0}
              >
                {allFilteredSelected ? "Clear visible" : "Select visible"}
              </Button>
            </div>
            <Input
              value={teacherSearch}
              onChange={(e) => setTeacherSearch(e.target.value)}
              placeholder="Search teachers..."
              className="h-9"
            />
            <div className="max-h-44 overflow-y-auto rounded-md border p-2 space-y-1">
              {teachersLoading ? (
                <div className="flex items-center justify-center py-6 text-sm text-muted-foreground">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading teachers...
                </div>
              ) : filteredTeachers.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {teachers.length === 0 ? "No teachers found." : "No teachers match your search."}
                </p>
              ) : (
                filteredTeachers.map((teacher) => {
                  const checked = selectedTeacherIds.includes(teacher.id)
                  return (
                    <label
                      key={teacher.id}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted/60"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(c) => toggleTeacher(teacher.id, c === true)}
                      />
                      <span className="truncate">
                        {teacher.fullName}
                        {teacher.employeeCode ? (
                          <span className="ml-1 text-muted-foreground">({teacher.employeeCode})</span>
                        ) : null}
                      </span>
                    </label>
                  )
                })
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {selectedTeacherIds.length} teacher{selectedTeacherIds.length === 1 ? "" : "s"} selected
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Start time</Label>
              <Select
                value={String(startTime)}
                onValueChange={(v) => {
                  const next = Number(v)
                  setStartTime(next)
                  if (endTime <= next) {
                    const later = TIME_OPTIONS.find((t) => t.value > next)
                    if (later) setEndTime(later.value)
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIME_OPTIONS.filter((t) => t.value < 18 * 60).map((t) => (
                    <SelectItem key={t.value} value={String(t.value)}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>End time</Label>
              <Select value={String(endTime)} onValueChange={(v) => setEndTime(Number(v))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {endOptions.map((t) => (
                    <SelectItem key={t.value} value={String(t.value)}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Days</Label>
            <div className="flex flex-wrap gap-3">
              {DAYS.map((day) => {
                const checked = selectedDays.includes(day)
                return (
                  <label key={day} className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(c) => toggleDay(day, c === true)}
                    />
                    {day.slice(0, 3)}
                  </label>
                )
              })}
            </div>
          </div>

          <label className="flex items-start gap-2 text-sm cursor-pointer">
            <Checkbox
              checked={skipExisting}
              onCheckedChange={(c) => setSkipExisting(c === true)}
              className="mt-0.5"
            />
            <span>
              <span className="font-medium">Skip teachers who already have availability</span>
              <span className="block text-xs text-muted-foreground mt-0.5">
                Leave unchecked to replace their current weekly schedule with this default.
              </span>
            </span>
          </label>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleApply}
            disabled={
              applyMutation.isPending ||
              selectedTeacherIds.length === 0 ||
              selectedDays.length === 0 ||
              startTime >= endTime
            }
          >
            {applyMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Apply default
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
