"use client"

import { useEffect, useMemo, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Loader2, Plus, Trash2, BookOpen, AlertCircle } from "lucide-react"
import { useSyllabusOptionsForMilestone } from "@/hooks/use-milestones"
import type { PaperBreakupTemplateItem } from "@/lib/api/exams"
import type { SyllabusOptions } from "@/lib/api/milestones"

type TopicOpt = SyllabusOptions["topics"][number]

export type DraftBreakupRow = {
  key: string
  unitId: string | null
  topicId: string | null
  unitTitle: string | null
  title: string
  maxMarks: string
  source: "syllabus" | "other"
}

function rowKey() {
  return `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

function templateToDraft(
  template: PaperBreakupTemplateItem[] | null | undefined
): DraftBreakupRow[] {
  if (!Array.isArray(template) || template.length === 0) return []
  return [...template]
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((item) => ({
      key: rowKey(),
      unitId: item.unitId ?? null,
      topicId: item.topicId ?? null,
      unitTitle: item.unitTitle ?? null,
      title: item.title || "",
      maxMarks: String(item.maxMarks ?? ""),
      source: item.source === "syllabus" && item.topicId ? "syllabus" : "other",
    }))
}

function draftToTemplate(rows: DraftBreakupRow[]): PaperBreakupTemplateItem[] {
  return rows.map((row, index) => ({
    sortOrder: index,
    unitId: row.unitId,
    topicId: row.topicId,
    unitTitle: row.unitTitle,
    title: row.title.trim(),
    maxMarks: Number(row.maxMarks),
    source: row.source === "syllabus" && row.topicId ? "syllabus" : "other",
  }))
}

interface PaperBreakupEditorProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  subjectName: string
  paperMaxMarks: number
  paperPassMarks: number
  initialTemplate?: PaperBreakupTemplateItem[] | null
  academicYearId: string | null
  sectionId: string | null
  subjectId: string | null
  saving?: boolean
  onSave: (template: PaperBreakupTemplateItem[] | null) => Promise<void> | void
}

export function PaperBreakupEditor({
  open,
  onOpenChange,
  subjectName,
  paperMaxMarks,
  paperPassMarks,
  initialTemplate,
  academicYearId,
  sectionId,
  subjectId,
  saving,
  onSave,
}: PaperBreakupEditorProps) {
  const [rows, setRows] = useState<DraftBreakupRow[]>([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  const { data: options, isLoading: optionsLoading } = useSyllabusOptionsForMilestone(
    open && academicYearId && sectionId && subjectId
      ? { academicYearId, sectionId, subjectId }
      : null
  )

  useEffect(() => {
    if (!open) return
    setRows(templateToDraft(initialTemplate))
    setSelectedTopicIds([])
    setPickerOpen(false)
    setError(null)
  }, [open, initialTemplate])

  const allocated = useMemo(
    () =>
      rows.reduce((sum, row) => {
        const n = Number(row.maxMarks)
        return Number.isFinite(n) && n > 0 ? sum + n : sum
      }, 0),
    [rows]
  )
  const remaining = paperMaxMarks - allocated
  const balanced = rows.length === 0 || Math.abs(remaining) < 0.001

  const topics: TopicOpt[] = options?.topics || []
  const topicsByUnit = useMemo(() => {
    const map = new Map<string, TopicOpt[]>()
    topics.forEach((t) => {
      const list = map.get(t.unitId) || []
      list.push(t)
      map.set(t.unitId, list)
    })
    return map
  }, [topics])

  const alreadyOnPaper = useMemo(() => {
    const set = new Set<string>()
    rows.forEach((r) => {
      if (r.topicId) set.add(r.topicId)
    })
    return set
  }, [rows])

  const addOther = () => {
    setRows((prev) => [
      ...prev,
      {
        key: rowKey(),
        unitId: null,
        topicId: null,
        unitTitle: null,
        title: "",
        maxMarks: remaining > 0 ? String(remaining) : "",
        source: "other",
      },
    ])
  }

  const updateRow = (key: string, patch: Partial<DraftBreakupRow>) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  }

  const removeRow = (key: string) => {
    setRows((prev) => prev.filter((r) => r.key !== key))
  }

  const togglePickerTopic = (id: string, checked: boolean) => {
    setSelectedTopicIds((prev) =>
      checked ? [...new Set([...prev, id])] : prev.filter((x) => x !== id)
    )
  }

  const applyPicker = () => {
    const toAdd = topics.filter(
      (t) => selectedTopicIds.includes(t.id) && !alreadyOnPaper.has(t.id)
    )
    if (toAdd.length === 0) {
      setPickerOpen(false)
      return
    }
    setRows((prev) => [
      ...prev,
      ...toAdd.map((t) => ({
        key: rowKey(),
        unitId: t.unitId,
        topicId: t.id,
        unitTitle: t.unitTitle || null,
        title: t.title,
        maxMarks: "",
        source: "syllabus" as const,
      })),
    ])
    setSelectedTopicIds([])
    setPickerOpen(false)
  }

  const handleSave = async () => {
    setError(null)
    if (rows.length === 0) {
      await onSave(null)
      return
    }
    for (const row of rows) {
      if (!row.title.trim()) {
        setError("Every topic needs a title.")
        return
      }
      const max = Number(row.maxMarks)
      if (!Number.isFinite(max) || max <= 0) {
        setError(`“${row.title || "Topic"}” needs max marks greater than 0.`)
        return
      }
    }
    if (!balanced) {
      setError(
        `Topic shares must total ${paperMaxMarks} (currently ${allocated}, remaining ${remaining}).`
      )
      return
    }
    await onSave(draftToTemplate(rows))
  }

  const units = options?.units || []

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b px-5 py-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4 text-primary" />
            Topic mark shares · {subjectName}
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            Define how total marks are split across topics. Pass marks ({paperPassMarks}) stay
            subject-level and are not split. Teachers will enter obtained marks on these rows
            automatically.
          </p>
        </DialogHeader>

        <div className="space-y-3 overflow-y-auto px-5 py-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="secondary">Paper max {paperMaxMarks}</Badge>
            <Badge variant="outline">Pass {paperPassMarks}</Badge>
            <Badge
              variant={balanced ? "default" : "destructive"}
              className={balanced ? "bg-emerald-600 hover:bg-emerald-600" : ""}
            >
              Allocated {allocated} · Remaining {remaining}
            </Badge>
            {options?.planId ? (
              <Badge variant="outline" className="font-normal">
                Syllabus plan linked
              </Badge>
            ) : (
              <Badge variant="outline" className="font-normal text-amber-700">
                No syllabus plan — use Other topics
              </Badge>
            )}
          </div>

          {rows.length === 0 ? (
            <div className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              No topic shares yet. Add from syllabus or create an Other topic.
              <br />
              <span className="text-xs">
                Leave empty to use total-only marks entry for this subject.
              </span>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-[minmax(0,1fr)_88px_36px] gap-2 px-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                <span>Chapter / topic</span>
                <span className="text-center">Max</span>
                <span className="sr-only">Remove</span>
              </div>
              {rows.map((row, index) => (
                <div
                  key={row.key}
                  className="grid grid-cols-[minmax(0,1fr)_88px_36px] items-start gap-2"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-muted-foreground">{index + 1}.</span>
                      {row.source === "other" ? (
                        <Badge variant="outline" className="px-1.5 py-0 text-[10px] font-normal">
                          Other
                        </Badge>
                      ) : row.unitTitle ? (
                        <Badge
                          variant="secondary"
                          className="max-w-full truncate px-1.5 py-0 text-[10px] font-normal"
                        >
                          {row.unitTitle}
                        </Badge>
                      ) : null}
                    </div>
                    <Input
                      value={row.title}
                      onChange={(e) => updateRow(row.key, { title: e.target.value })}
                      placeholder="Topic title"
                      className="h-8 text-sm"
                      readOnly={row.source === "syllabus" && !!row.topicId}
                    />
                  </div>
                  <Input
                    type="number"
                    min={0}
                    step="any"
                    value={row.maxMarks}
                    onChange={(e) => updateRow(row.key, { maxMarks: e.target.value })}
                    placeholder="Max"
                    className="h-8 text-center text-sm font-semibold"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => removeRow(row.key)}
                    aria-label="Remove topic"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="default"
              disabled={!academicYearId || !sectionId || !subjectId}
              onClick={() => setPickerOpen(true)}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              From syllabus
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={addOther}>
              <Plus className="mr-1 h-3.5 w-3.5" />
              Other topic
            </Button>
            {rows.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-muted-foreground"
                onClick={() => setRows([])}
              >
                Clear all
              </Button>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {error}
            </div>
          )}
        </div>

        <DialogFooter className="border-t px-5 py-3">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={!!saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Save breakup
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* Syllabus multi-select */}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="flex max-h-[85vh] max-w-md flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b px-4 py-3">
            <DialogTitle className="text-base">Add from syllabus</DialogTitle>
            <p className="text-xs text-muted-foreground">
              {subjectName}
              {options?.planId ? " · plan available" : " · no plan found"}
            </p>
          </DialogHeader>
          <div className="flex-1 space-y-2 overflow-y-auto px-4 py-3">
            {optionsLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : units.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No syllabus units/topics for this section-subject. Use Other topic instead.
              </p>
            ) : (
              units.map((unit: { id: string; title: string }) => {
                const unitTopics = topicsByUnit.get(unit.id) || []
                if (unitTopics.length === 0) return null
                return (
                  <div key={unit.id} className="overflow-hidden rounded-lg border">
                    <div className="bg-muted/40 px-3 py-2 text-xs font-semibold">{unit.title}</div>
                    <div className="divide-y">
                      {unitTopics.map((t: TopicOpt) => {
                        const onPaper = alreadyOnPaper.has(t.id)
                        const checked = onPaper || selectedTopicIds.includes(t.id)
                        return (
                          <label
                            key={t.id}
                            className={`flex cursor-pointer items-start gap-2.5 px-3 py-2.5 text-sm ${
                              onPaper ? "bg-muted/20 opacity-70" : "hover:bg-muted/30"
                            }`}
                          >
                            <Checkbox
                              checked={checked}
                              disabled={onPaper}
                              onCheckedChange={(v) => togglePickerTopic(t.id, v === true)}
                              className="mt-0.5"
                            />
                            <div className="min-w-0">
                              <div className="font-medium leading-snug">{t.title}</div>
                              <div className="text-[11px] text-muted-foreground">
                                {onPaper ? "Already on paper" : t.status || "topic"}
                              </div>
                            </div>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )
              })
            )}
          </div>
          <DialogFooter className="border-t px-4 py-3">
            <div className="mr-auto text-xs text-muted-foreground">
              {selectedTopicIds.filter((id) => !alreadyOnPaper.has(id)).length} selected
            </div>
            <Button type="button" variant="outline" onClick={() => setPickerOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={applyPicker}>
              Add selected
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  )
}
