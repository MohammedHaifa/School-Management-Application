"use client"

import { useState } from "react"
import { Check, ListTree, Pencil, Plus, Trash2, X } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TitleTagCombobox } from "@/components/syllabus/title-tag-combobox"
import {
  useAddSyllabusTopic,
  useAddSyllabusUnit,
  useDeleteSyllabusTopic,
  useDeleteSyllabusUnit,
  useUpdateSyllabusTopic,
  useUpdateSyllabusUnit,
} from "@/hooks/use-syllabus"
import { topicRowClass, topicStatusClass } from "@/components/syllabus/topic-status"
import type { SyllabusTopic, SyllabusUnit } from "@/lib/api/syllabus"

interface Props {
  planId: string
  subjectId?: string | null
  units: SyllabusUnit[]
  canWrite: boolean
}

export function SyllabusPlanStructure({ planId, subjectId, units, canWrite }: Props) {
  const addUnit = useAddSyllabusUnit()
  const updateUnit = useUpdateSyllabusUnit()
  const deleteUnit = useDeleteSyllabusUnit()
  const addTopic = useAddSyllabusTopic()
  const updateTopic = useUpdateSyllabusTopic()
  const deleteTopic = useDeleteSyllabusTopic()

  const [newUnitTitle, setNewUnitTitle] = useState("")
  const [newTopicTitles, setNewTopicTitles] = useState<Record<string, string>>({})
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null)
  const [editingUnitTitle, setEditingUnitTitle] = useState("")
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null)
  const [editingTopicTitle, setEditingTopicTitle] = useState("")

  const handleAddUnit = async () => {
    const title = newUnitTitle.trim()
    if (!title) return
    await addUnit.mutateAsync({ planId, title })
    setNewUnitTitle("")
  }

  const handleAddTopic = async (unitId: string) => {
    const title = (newTopicTitles[unitId] || "").trim()
    if (!title) return
    await addTopic.mutateAsync({ unitId, planId, title })
    setNewTopicTitles((prev) => ({ ...prev, [unitId]: "" }))
  }

  const saveUnit = async (unitId: string) => {
    const title = editingUnitTitle.trim()
    if (!title) return
    await updateUnit.mutateAsync({ unitId, planId, title })
    setEditingUnitId(null)
  }

  const saveTopic = async (topicId: string) => {
    const title = editingTopicTitle.trim()
    if (!title) return
    await updateTopic.mutateAsync({ topicId, planId, title })
    setEditingTopicId(null)
  }

  const addChapterBar = canWrite ? (
    <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2">
      <TitleTagCombobox
        kind="unit"
        subjectId={subjectId}
        value={newUnitTitle}
        onChange={setNewUnitTitle}
        onSubmit={handleAddUnit}
        placeholder="New chapter title"
        className="min-w-0"
      />
      <Button
        size="sm"
        className="h-8 shrink-0"
        onClick={handleAddUnit}
        disabled={addUnit.isPending}
      >
        <Plus className="h-3.5 w-3.5" />
        Add unit
      </Button>
    </div>
  ) : null

  return (
    <div className="space-y-3">
      {addChapterBar}
      {units.length === 0 ? (
        <div className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No chapters yet. Add one above to start the plan.
        </div>
      ) : (
        <Accordion
          type="multiple"
          defaultValue={units[0] ? [units[0].id] : []}
          className="overflow-hidden rounded-lg border bg-card"
        >
          {units.map((unit, ui) => (
            <AccordionItem key={unit.id} value={unit.id} className="px-0">
              <div className="flex items-center gap-1 pr-2">
                <AccordionTrigger className="min-w-0 flex-1 px-3 py-2 hover:no-underline">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-200 text-[11px] font-semibold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {ui + 1}
                    </span>
                    <span className="truncate font-semibold text-slate-900 dark:text-slate-50">{unit.title}</span>
                    <Badge variant="secondary" className="shrink-0 font-normal">
                      {unit.topics?.length || 0} topics
                    </Badge>
                  </div>
                </AccordionTrigger>
                {canWrite && (
                  <div className="flex shrink-0 items-center">
                    {editingUnitId === unit.id ? (
                      <>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={() => saveUnit(unit.id)}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={() => setEditingUnitId(null)}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={() => {
                          setEditingUnitId(unit.id)
                          setEditingUnitTitle(unit.title)
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => {
                        if (!confirm(`Delete chapter “${unit.title}” and its topics?`)) return
                        deleteUnit.mutate({ unitId: unit.id, planId })
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
              {editingUnitId === unit.id && (
                <div className="border-t bg-muted/20 px-3 py-2">
                  <Input
                    value={editingUnitTitle}
                    onChange={(e) => setEditingUnitTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault()
                        saveUnit(unit.id)
                      }
                      if (e.key === "Escape") setEditingUnitId(null)
                    }}
                    autoFocus
                    className="h-8"
                  />
                </div>
              )}
              <AccordionContent className="px-0 pb-0">
                <div className="border-t border-sky-100 bg-sky-50/40 pl-6 dark:border-sky-900/40 dark:bg-sky-950/15">
                  {(unit.topics || []).length === 0 && (
                    <p className="px-3 py-2 text-xs text-sky-800/70 dark:text-sky-200/70">
                      No topics in this chapter yet.
                    </p>
                  )}
                  {(unit.topics || []).map((topic: SyllabusTopic, ti: number) => (
                    <div key={topic.id} className={topicRowClass(topic.status)}>
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-200 text-[11px] font-semibold tabular-nums text-sky-900 dark:bg-sky-800 dark:text-sky-50">
                        {ti + 1}
                      </span>
                      <ListTree className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-300" />
                      {editingTopicId === topic.id ? (
                        <Input
                          value={editingTopicTitle}
                          onChange={(e) => setEditingTopicTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault()
                              saveTopic(topic.id)
                            }
                            if (e.key === "Escape") setEditingTopicId(null)
                          }}
                          autoFocus
                          className="h-7 flex-1"
                        />
                      ) : (
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-sky-950 dark:text-sky-50">
                          {topic.title}
                        </span>
                      )}
                      <Badge className={cn("shrink-0 capitalize", topicStatusClass(topic.status))}>
                        {topic.status.replace("_", " ")}
                      </Badge>
                      {canWrite &&
                        (editingTopicId === topic.id ? (
                          <>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              onClick={() => saveTopic(topic.id)}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              onClick={() => setEditingTopicId(null)}
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              onClick={() => {
                                setEditingTopicId(topic.id)
                                setEditingTopicTitle(topic.title)
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-destructive hover:text-destructive"
                              onClick={() =>
                                deleteTopic.mutate({ topicId: topic.id, planId })
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        ))}
                    </div>
                  ))}
                  {canWrite && (
                    <div className="flex items-center gap-2 border-t border-sky-100 bg-sky-100/50 px-3 py-2 dark:border-sky-900/40 dark:bg-sky-950/30">
                      <TitleTagCombobox
                        kind="topic"
                        subjectId={subjectId}
                        value={newTopicTitles[unit.id] || ""}
                        onChange={(v) =>
                          setNewTopicTitles((prev) => ({ ...prev, [unit.id]: v }))
                        }
                        onSubmit={() => handleAddTopic(unit.id)}
                        placeholder="Add a topic"
                        className="min-w-0"
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        className="h-8 shrink-0"
                        onClick={() => handleAddTopic(unit.id)}
                        disabled={addTopic.isPending}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Topic
                      </Button>
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </div>
  )
}
