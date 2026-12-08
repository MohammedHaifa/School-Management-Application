"use client"

import { useMemo, useState } from "react"
import { Check, ChevronsUpDown, UserRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { useEligibleTeachers } from "@/hooks/use-teacher-assignments"
import { useTeachingStaff } from "@/hooks/use-teachers"
import { cn } from "@/lib/utils"
import { initials } from "@/components/teacher-assignments/assignment-tones"
import type { TeacherAssignment } from "@/lib/api/teacher-assignments"

export const UNASSIGNED_TEACHER = "__unassigned__"

interface TeacherOption {
  teacherId: string
  fullName: string
  employeeCode?: string
  expertiseLevel?: string
  isEligible: boolean
}

interface SubjectTeacherSelectProps {
  sectionSubjectId: string
  value: string
  assignment: TeacherAssignment | null
  disabled?: boolean
  allowAnyTeacher?: boolean
  dirty?: boolean
  onChange: (teacherId: string, meta: { isEligible: boolean }) => void
}

function optionLabel(teacher: TeacherOption) {
  return teacher.employeeCode ? `${teacher.fullName} (${teacher.employeeCode})` : teacher.fullName
}

export function SubjectTeacherSelect({
  sectionSubjectId,
  value,
  assignment,
  disabled,
  allowAnyTeacher,
  dirty,
  onChange,
}: SubjectTeacherSelectProps) {
  const [open, setOpen] = useState(false)
  const { data: eligibleTeachers, isLoading: loadingEligible } = useEligibleTeachers(
    sectionSubjectId,
    "subject_teacher",
  )
  const needsFallback = allowAnyTeacher || (!loadingEligible && (eligibleTeachers?.length ?? 0) === 0)
  const { data: allTeachers, isLoading: loadingAll } = useTeachingStaff({
    status: "active",
    enabled: needsFallback,
  })

  const options = useMemo<TeacherOption[]>(() => {
    const byId = new Map<string, TeacherOption>()

    for (const teacher of eligibleTeachers || []) {
      byId.set(teacher.teacherId, {
        teacherId: teacher.teacherId,
        fullName: teacher.fullName,
        employeeCode: teacher.employeeCode,
        expertiseLevel: teacher.expertiseLevel,
        isEligible: true,
      })
    }

    if (needsFallback) {
      for (const teacher of allTeachers || []) {
        if (byId.has(teacher.id)) continue
        byId.set(teacher.id, {
          teacherId: teacher.id,
          fullName: teacher.fullName,
          employeeCode: teacher.employeeCode,
          isEligible: false,
        })
      }
    }

    if (assignment?.teacher && !byId.has(assignment.teacherId)) {
      byId.set(assignment.teacherId, {
        teacherId: assignment.teacherId,
        fullName: assignment.teacher.fullName,
        employeeCode: assignment.teacher.employeeCode,
        isEligible: false,
      })
    }

    return [...byId.values()].sort((a, b) => a.fullName.localeCompare(b.fullName))
  }, [allTeachers, assignment, eligibleTeachers, needsFallback])

  const selectedId = value || UNASSIGNED_TEACHER
  const selected = options.find((option) => option.teacherId === selectedId)
  const isLoading = loadingEligible || (needsFallback && loadingAll)
  const usedFallback = needsFallback && (eligibleTeachers?.length ?? 0) === 0

  const handleSelect = (nextTeacherId: string) => {
    setOpen(false)
    if (disabled || nextTeacherId === selectedId) return
    const picked = options.find((option) => option.teacherId === nextTeacherId)
    onChange(nextTeacherId, { isEligible: Boolean(picked?.isEligible) })
  }

  return (
    <div className="space-y-1.5">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled || isLoading}
            className={cn(
              "h-11 w-full justify-between px-2.5 font-normal shadow-none",
              selected
                ? "border-violet-200 bg-violet-50/80 text-violet-950 hover:bg-violet-100/80 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-50 dark:hover:bg-violet-950/70"
                : "border-dashed border-amber-300 bg-amber-50/70 text-amber-900 hover:bg-amber-100/80 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100",
              dirty && "ring-2 ring-violet-400/70 ring-offset-1 ring-offset-background",
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              {selected ? (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-600 text-[11px] font-semibold text-white">
                  {initials(selected.fullName)}
                </span>
              ) : (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-200 text-amber-800 dark:bg-amber-900 dark:text-amber-100">
                  <UserRound className="h-3.5 w-3.5" />
                </span>
              )}
              <span className="truncate">
                {isLoading ? "Loading teachers..." : selected ? optionLabel(selected) : "Select teacher"}
              </span>
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-64 p-0" align="start">
          <Command>
            <CommandInput placeholder="Search teacher..." />
            <CommandList>
              <CommandEmpty>{isLoading ? "Loading teachers..." : "No teachers found"}</CommandEmpty>
              <CommandGroup>
                <CommandItem value="unassigned" onSelect={() => handleSelect(UNASSIGNED_TEACHER)}>
                  <Check className={cn("h-4 w-4", selectedId === UNASSIGNED_TEACHER ? "opacity-100" : "opacity-0")} />
                  Unassigned
                </CommandItem>
                {options.map((teacher) => (
                  <CommandItem
                    key={teacher.teacherId}
                    value={`${teacher.fullName} ${teacher.employeeCode || ""} ${teacher.teacherId}`}
                    onSelect={() => handleSelect(teacher.teacherId)}
                  >
                    <Check
                      className={cn("h-4 w-4", selectedId === teacher.teacherId ? "opacity-100" : "opacity-0")}
                    />
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                      <span className="truncate">{optionLabel(teacher)}</span>
                      {teacher.expertiseLevel ? (
                        <Badge className="shrink-0 border-transparent bg-indigo-100 text-xs text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200">
                          {teacher.expertiseLevel}
                        </Badge>
                      ) : null}
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {usedFallback ? (
        <p className="text-xs text-muted-foreground">No capability match — showing all teachers</p>
      ) : null}
    </div>
  )
}
