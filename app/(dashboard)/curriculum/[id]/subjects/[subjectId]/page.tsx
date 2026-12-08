"use client"

import { use, useState } from "react"
import Link from "next/link"
import { Loader2, Plus, Trash2 } from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  useCreatePlatformTopic,
  useCreatePlatformUnit,
  useDeletePlatformTopic,
  useDeletePlatformUnit,
  usePlatformSubject,
} from "@/hooks/use-platform-syllabus"

export default function CurriculumSubjectPage({
  params,
}: {
  params: Promise<{ id: string; subjectId: string }>
}) {
  const { id, subjectId } = use(params)
  const { data: subject, isLoading } = usePlatformSubject(subjectId)
  const addUnit = useCreatePlatformUnit()
  const deleteUnit = useDeletePlatformUnit()
  const addTopic = useCreatePlatformTopic()
  const deleteTopic = useDeletePlatformTopic()
  const [unitTitle, setUnitTitle] = useState("")
  const [topicTitles, setTopicTitles] = useState<Record<string, string>>({})

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!subject) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        Subject not found.{" "}
        <Link href={`/curriculum/${id}`} className="text-primary underline">
          Back
        </Link>
      </p>
    )
  }

  const syllabusName = subject.grade?.syllabus?.name || "Curriculum"
  const gradeName = subject.grade?.name || "Grade"

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Curriculum", href: "/curriculum" },
          { label: syllabusName, href: `/curriculum/${id}` },
          { label: `${gradeName} · ${subject.name}` },
        ]}
      />
      <PageHeader
        title={subject.name}
        description={`${gradeName} — unit and topic titles only (textbook index).`}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Units and topics</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              value={unitTitle}
              onChange={(e) => setUnitTitle(e.target.value)}
              placeholder="Add a unit (chapter title)"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  const title = unitTitle.trim()
                  if (!title) return
                  addUnit.mutate(
                    { subjectId, title },
                    { onSuccess: () => setUnitTitle("") }
                  )
                }
              }}
            />
            <Button
              disabled={!unitTitle.trim() || addUnit.isPending}
              onClick={() => {
                const title = unitTitle.trim()
                if (!title) return
                addUnit.mutate(
                  { subjectId, title },
                  { onSuccess: () => setUnitTitle("") }
                )
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add unit
            </Button>
          </div>

          {(subject.units || []).length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No units yet. Add one, or upload a grade file from the previous page.
            </p>
          ) : (
            <div className="space-y-3">
              {(subject.units || []).map((unit) => (
                <div key={unit.id} className="rounded-lg border p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="font-medium">{unit.title}</p>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => {
                        if (confirm(`Delete unit “${unit.title}”?`)) {
                          deleteUnit.mutate({ unitId: unit.id, subjectId })
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <ul className="space-y-1 pb-2">
                    {(unit.topics || []).map((topic) => (
                      <li
                        key={topic.id}
                        className="flex items-center justify-between rounded-md px-2 py-1 text-sm hover:bg-muted/50"
                      >
                        <span>{topic.title}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() =>
                            deleteTopic.mutate({ topicId: topic.id, subjectId })
                          }
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                  <div className="flex gap-2">
                    <Input
                      value={topicTitles[unit.id] || ""}
                      onChange={(e) =>
                        setTopicTitles((prev) => ({ ...prev, [unit.id]: e.target.value }))
                      }
                      placeholder="Add a topic"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          const title = (topicTitles[unit.id] || "").trim()
                          if (!title) return
                          addTopic.mutate(
                            { unitId: unit.id, subjectId, title },
                            {
                              onSuccess: () =>
                                setTopicTitles((prev) => ({ ...prev, [unit.id]: "" })),
                            }
                          )
                        }
                      }}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!(topicTitles[unit.id] || "").trim() || addTopic.isPending}
                      onClick={() => {
                        const title = (topicTitles[unit.id] || "").trim()
                        if (!title) return
                        addTopic.mutate(
                          { unitId: unit.id, subjectId, title },
                          {
                            onSuccess: () =>
                              setTopicTitles((prev) => ({ ...prev, [unit.id]: "" })),
                          }
                        )
                      }}
                    >
                      Add topic
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
