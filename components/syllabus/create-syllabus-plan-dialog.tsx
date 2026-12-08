"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useSyllabusPlans, useCreateSyllabusPlan } from "@/hooks/use-syllabus"
import type { SyllabusPlan } from "@/lib/api/syllabus"
import { cn } from "@/lib/utils"
import { Loader2 } from "lucide-react"

export interface SyllabusPlanTarget {
  sectionSubjectId: string
  subjectId?: string
  subjectName?: string
  gradeName?: string
  sectionName?: string
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  academicYearId: string
  academicYearName?: string
  target: SyllabusPlanTarget | null
}

function sourceLabel(plan: SyllabusPlan) {
  const place = [
    plan.sectionSubject?.section?.grade?.gradeName,
    plan.sectionSubject?.section?.sectionName,
    plan.sectionSubject?.subject?.subjectName,
  ]
    .filter(Boolean)
    .join(" · ")
  const year = plan.academicYear?.name
  const chapters = plan.unitCount ? `${plan.unitCount} chapters` : "No chapters"
  return [place, year, chapters].filter(Boolean).join(" · ")
}

export function CreateSyllabusPlanDialog({
  open,
  onOpenChange,
  academicYearId,
  academicYearName,
  target,
}: Props) {
  const router = useRouter()
  const createPlan = useCreateSyllabusPlan()
  const [mode, setMode] = useState<"copy" | "blank">("copy")
  const [copyFromPlanId, setCopyFromPlanId] = useState("")

  const sourceFilters = open
    ? target?.subjectId
      ? { subjectId: target.subjectId }
      : academicYearId
        ? { academicYearId }
        : undefined
    : undefined
  const { data: sourcePlansData, isLoading: loadingSources } = useSyllabusPlans(sourceFilters, {
    enabled: open && Boolean(sourceFilters),
  })
  const sourcePlans: SyllabusPlan[] = sourcePlansData ?? []

  const eligibleSources = useMemo(
    () =>
      sourcePlans.filter(
        (plan) =>
          plan.sectionSubjectId !== target?.sectionSubjectId &&
          (plan.unitCount > 0 || (plan.totalTopics ?? 0) > 0),
      ),
    [sourcePlans, target?.sectionSubjectId],
  )

  useEffect(() => {
    if (!open) return
    setMode(eligibleSources.length > 0 ? "copy" : "blank")
    setCopyFromPlanId(eligibleSources[0]?.id || "")
  }, [open, eligibleSources])

  const contextLabel = [
    target?.gradeName,
    target?.sectionName,
    target?.subjectName,
    academicYearName,
  ]
    .filter(Boolean)
    .join(" · ")

  const canSubmit =
    !!academicYearId &&
    !!target?.sectionSubjectId &&
    (mode === "blank" || !!copyFromPlanId) &&
    !createPlan.isPending

  const handleCreate = async () => {
    if (!canSubmit || !target) return
    try {
      const res = await createPlan.mutateAsync({
        academicYearId,
        sectionSubjectId: target.sectionSubjectId,
        title: contextLabel || undefined,
        ...(mode === "copy" && copyFromPlanId ? { copyFromPlanId } : {}),
      })
      onOpenChange(false)
      const planId = res.data?.id
      if (planId) router.push(`/syllabus/${planId}`)
    } catch {
      // toast in hook
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Create syllabus plan</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <p className="text-sm text-muted-foreground">
            Creating for <span className="font-medium text-foreground">{contextLabel || "this subject"}</span>
          </p>

          <div className="space-y-2">
            <Label>Structure</Label>
            <button
              type="button"
              onClick={() => setMode("copy")}
              className={cn(
                "w-full rounded-lg border p-3 text-left text-sm transition-colors",
                mode === "copy" ? "border-primary bg-primary/5" : "hover:bg-muted/50",
              )}
            >
              <div className="font-medium">Copy from another section</div>
              <div className="text-xs text-muted-foreground">
                Copy chapters and topics from a saved plan. Progress resets to Planned.
              </div>
            </button>
            <button
              type="button"
              onClick={() => setMode("blank")}
              className={cn(
                "w-full rounded-lg border p-3 text-left text-sm transition-colors",
                mode === "blank" ? "border-primary bg-primary/5" : "hover:bg-muted/50",
              )}
            >
              <div className="font-medium">Start blank</div>
              <div className="text-xs text-muted-foreground">Add chapters and topics from scratch</div>
            </button>
          </div>

          {mode === "copy" ? (
            <div className="space-y-2">
              <Label>Saved section to copy from</Label>
              <Select
                value={copyFromPlanId}
                onValueChange={setCopyFromPlanId}
                disabled={loadingSources || eligibleSources.length === 0}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      loadingSources
                        ? "Loading saved plans..."
                        : eligibleSources.length === 0
                          ? "No other saved plans for this subject"
                          : "Select a saved section"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {eligibleSources.length === 0 ? (
                    <SelectItem value="__none" disabled>
                      No other saved plans for this subject
                    </SelectItem>
                  ) : (
                    eligibleSources.map((plan) => (
                      <SelectItem key={plan.id} value={plan.id}>
                        {sourceLabel(plan)}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Includes other sections and earlier academic years. Plans stay independent after copy.
              </p>
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleCreate} disabled={!canSubmit}>
            {createPlan.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Create plan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
