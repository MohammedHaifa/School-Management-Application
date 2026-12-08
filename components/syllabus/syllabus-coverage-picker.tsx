"use client"

import { useMemo } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Loader2 } from "lucide-react"
import type { SyllabusOptions } from "@/lib/api/milestones"

type UnitOpt = SyllabusOptions["units"][number]
type TopicOpt = SyllabusOptions["topics"][number]

export interface SyllabusCoverageSuggestion {
  title: string
  weekNumber: number
  unitIds: string[]
  topicIds: string[]
}

interface Props {
  options: SyllabusOptions | undefined
  loading?: boolean
  unitIds: string[]
  topicIds: string[]
  onChange: (next: { unitIds: string[]; topicIds: string[] }) => void
  suggestion?: SyllabusCoverageSuggestion | null
}

export function SyllabusCoveragePicker({
  options,
  loading,
  unitIds,
  topicIds,
  onChange,
  suggestion,
}: Props) {
  const units: UnitOpt[] = options?.units || []
  const topics: TopicOpt[] = options?.topics || []

  const topicsByUnit = useMemo(() => {
    const m = new Map<string, TopicOpt[]>()
    topics.forEach((t) => {
      const list = m.get(t.unitId) || []
      list.push(t)
      m.set(t.unitId, list)
    })
    return m
  }, [topics])

  const toggleUnit = (unit: UnitOpt, checked: boolean) => {
    const childIds = (topicsByUnit.get(unit.id) || []).map((t) => t.id)
    onChange({
      unitIds: checked ? [...new Set([...unitIds, unit.id])] : unitIds.filter((x) => x !== unit.id),
      topicIds: checked
        ? [...new Set([...topicIds, ...childIds])]
        : topicIds.filter((x) => !childIds.includes(x)),
    })
  }

  const toggleTopic = (topic: TopicOpt, checked: boolean) => {
    const nextTopics = checked
      ? [...new Set([...topicIds, topic.id])]
      : topicIds.filter((x) => x !== topic.id)
    const siblings = topicsByUnit.get(topic.unitId) || []
    const allSiblingsOn =
      siblings.length > 0 && siblings.every((t) => nextTopics.includes(t.id))
    onChange({
      unitIds: allSiblingsOn
        ? [...new Set([...unitIds, topic.unitId])]
        : unitIds.filter((x) => x !== topic.unitId),
      topicIds: nextTopics,
    })
  }

  const unitCheckedState = (unit: UnitOpt): boolean | "indeterminate" => {
    const childIds = (topicsByUnit.get(unit.id) || []).map((t) => t.id)
    const selectedChildren = childIds.filter((id) => topicIds.includes(id)).length
    if (unitIds.includes(unit.id) || (childIds.length > 0 && selectedChildren === childIds.length)) {
      return true
    }
    if (selectedChildren > 0) return "indeterminate"
    return false
  }

  if (loading) {
    return (
      <div className="flex justify-center py-6">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!units.length && !topics.length) {
    return (
      <p className="text-sm text-muted-foreground border rounded-md p-3">
        No syllabus chapters or topics for this section-subject yet. Add a syllabus plan,
        or keep a free-text title.
      </p>
    )
  }

  return (
    <div className="space-y-2">
      {suggestion && (suggestion.unitIds.length > 0 || suggestion.topicIds.length > 0) && (
        <div className="rounded-md border border-primary/20 bg-primary/5 px-3 py-2 space-y-2">
          <p className="text-xs text-muted-foreground">
            This week’s milestone (W{suggestion.weekNumber}):{" "}
            <span className="font-medium text-foreground">{suggestion.title}</span>
          </p>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() =>
              onChange({
                unitIds: suggestion.unitIds,
                topicIds: suggestion.topicIds,
              })
            }
          >
            Use this week’s chapters
          </Button>
        </div>
      )}

      <div className="border rounded-md max-h-80 overflow-y-auto p-2 space-y-2 bg-muted/20">
        {units.map((u) => {
          const ut = topicsByUnit.get(u.id) || []
          const chapterState = unitCheckedState(u)
          return (
            <div key={u.id} className="rounded-md">
              <label className="flex items-start gap-2 rounded-md px-2 py-1.5 hover:bg-background cursor-pointer text-sm">
                <Checkbox
                  checked={chapterState}
                  onCheckedChange={(c) => toggleUnit(u, c === true)}
                />
                <span>
                  <span className="font-medium">{u.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {ut.length
                      ? `${ut.length} topic${ut.length === 1 ? "" : "s"} · tick chapter to select all`
                      : "Whole chapter"}
                  </span>
                </span>
              </label>
              {ut.length > 0 && (
                <div className="ml-4 border-l border-border/70 pl-2 mt-0.5 space-y-0.5">
                  {ut.map((t) => (
                    <label
                      key={t.id}
                      className="flex items-start gap-2 rounded-md px-2 py-1.5 hover:bg-background cursor-pointer text-sm"
                    >
                      <Checkbox
                        checked={topicIds.includes(t.id)}
                        onCheckedChange={(c) => toggleTopic(t, c === true)}
                      />
                      <span>{t.title}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        {unitIds.length} chapter(s) · {topicIds.length} topic(s) selected
      </p>
      {(unitIds.length > 0 || topicIds.length > 0) && (
        <div className="flex flex-wrap gap-1">
          {units
            .filter((u) => unitIds.includes(u.id))
            .map((u) => (
              <Badge key={u.id} variant="secondary" className="bg-emerald-100 text-emerald-800">
                {u.title}
              </Badge>
            ))}
          {topics
            .filter((t) => topicIds.includes(t.id))
            .map((t) => (
              <Badge key={t.id} variant="secondary" className="bg-indigo-100 text-indigo-800">
                {t.title}
              </Badge>
            ))}
        </div>
      )}
    </div>
  )
}
