"use client"

import { use, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Download, Loader2, Plus, RefreshCw, Trash2, Upload } from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ImportGradeDialog } from "@/components/curriculum/import-grade-dialog"
import {
  useCreatePlatformGrade,
  useCreatePlatformSubject,
  useDeletePlatformGrade,
  useDeletePlatformSubject,
  usePlatformSyllabus,
  useSyncGradeFromTextbooks,
  useUpdatePlatformSyllabus,
} from "@/hooks/use-platform-syllabus"
import { platformSyllabusApi } from "@/lib/api/platform-syllabus"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import type { PlatformSyllabusStatus } from "@/lib/api/platform-syllabus"

export default function CurriculumDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const router = useRouter()
  const { data: syllabus, isLoading } = usePlatformSyllabus(id)
  const update = useUpdatePlatformSyllabus()
  const addGrade = useCreatePlatformGrade()
  const deleteGrade = useDeletePlatformGrade()
  const addSubject = useCreatePlatformSubject()
  const deleteSubject = useDeletePlatformSubject()
  const syncTextbooks = useSyncGradeFromTextbooks()

  const grades = syllabus?.grades ?? []
  const [selectedGradeId, setSelectedGradeId] = useState<string>("")
  const [newGrade, setNewGrade] = useState("")
  const [newSubject, setNewSubject] = useState("")
  const [importOpen, setImportOpen] = useState(false)

  const selectedGrade = useMemo(() => {
    if (!grades.length) return null
    return grades.find((g) => g.id === selectedGradeId) || grades[0]
  }, [grades, selectedGradeId])

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!syllabus) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        Syllabus not found.{" "}
        <Link href="/curriculum" className="text-primary underline">
          Back
        </Link>
      </p>
    )
  }

  const grade = selectedGrade

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[{ label: "Curriculum", href: "/curriculum" }, { label: syllabus.name }]}
      />
      <PageHeader
        title={syllabus.name}
        description="Textbook index only — unit and topic titles. Upload and download are per grade."
      >
        <Select
          value={syllabus.status}
          onValueChange={(status) =>
            update.mutate({ id, data: { status: status as PlatformSyllabusStatus } })
          }
        >
          <SelectTrigger className="w-[140px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="published">Published</SelectItem>
          </SelectContent>
        </Select>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Grades</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                value={newGrade}
                onChange={(e) => setNewGrade(e.target.value)}
                placeholder="Class 10"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    const name = newGrade.trim()
                    if (!name) return
                    addGrade.mutate(
                      { syllabusId: id, name },
                      { onSuccess: () => setNewGrade("") }
                    )
                  }
                }}
              />
              <Button
                size="icon"
                disabled={!newGrade.trim() || addGrade.isPending}
                onClick={() => {
                  const name = newGrade.trim()
                  if (!name) return
                  addGrade.mutate(
                    { syllabusId: id, name },
                    { onSuccess: () => setNewGrade("") }
                  )
                }}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <div className="space-y-1">
              {grades.length === 0 ? (
                <p className="px-1 py-4 text-xs text-muted-foreground">Add a grade, then upload its file.</p>
              ) : (
                grades.map((g) => (
                  <div key={g.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedGradeId(g.id)}
                      className={cn(
                        "flex min-w-0 flex-1 items-center justify-between rounded-lg px-3 py-2 text-left text-sm",
                        (grade?.id === g.id)
                          ? "bg-primary text-primary-foreground"
                          : "hover:bg-muted"
                      )}
                    >
                      <span className="truncate">{g.name}</span>
                      <span className="text-xs opacity-80">{g.subjectCount}</span>
                    </button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0"
                      onClick={() => {
                        if (confirm(`Delete ${g.name}?`)) {
                          deleteGrade.mutate({ gradeId: g.id, syllabusId: id })
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
            <div>
              <CardTitle className="text-base">
                {grade ? `Subjects in ${grade.name}` : "Subjects"}
              </CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Download or upload this grade only.
              </p>
            </div>
            {grade ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    try {
                      await platformSyllabusApi.exportGrade(grade.id, grade.name)
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : "Download failed")
                    }
                  }}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Download grade
                </Button>
                <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
                  <Upload className="mr-2 h-4 w-4" />
                  Upload grade
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={syncTextbooks.isPending}
                  onClick={() =>
                    syncTextbooks.mutate({ gradeId: grade.id, syllabusId: id })
                  }
                >
                  {syncTextbooks.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="mr-2 h-4 w-4" />
                  )}
                  Sync with textbooks
                </Button>
              </div>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-4">
            {!grade ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Add a grade to manage subjects and files.
              </p>
            ) : (
              <>
                <div className="flex gap-2">
                  <Input
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                    placeholder="Science"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault()
                        const name = newSubject.trim()
                        if (!name) return
                        addSubject.mutate(
                          { gradeId: grade.id, syllabusId: id, name },
                          { onSuccess: () => setNewSubject("") }
                        )
                      }
                    }}
                  />
                  <Button
                    disabled={!newSubject.trim() || addSubject.isPending}
                    onClick={() => {
                      const name = newSubject.trim()
                      if (!name) return
                      addSubject.mutate(
                        { gradeId: grade.id, syllabusId: id, name },
                        { onSuccess: () => setNewSubject("") }
                      )
                    }}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add subject
                  </Button>
                </div>

                {(grade.subjects || []).length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No subjects yet. Add one or upload a grade file.
                  </p>
                ) : (
                  <div className="divide-y rounded-lg border">
                    {(grade.subjects || []).map((subject) => (
                      <div
                        key={subject.id}
                        className="flex items-center justify-between gap-3 px-3 py-2.5"
                      >
                        <button
                          type="button"
                          className="min-w-0 flex-1 text-left"
                          onClick={() =>
                            router.push(`/curriculum/${id}/subjects/${subject.id}`)
                          }
                        >
                          <div className="font-medium">{subject.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {subject.unitCount} units · {subject.topicCount} topics
                          </div>
                        </button>
                        <Badge variant="outline">Open</Badge>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => {
                            if (confirm(`Delete ${subject.name}?`)) {
                              deleteSubject.mutate({
                                subjectId: subject.id,
                                gradeId: grade.id,
                                syllabusId: id,
                              })
                            }
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {grade ? (
        <ImportGradeDialog
          open={importOpen}
          onOpenChange={setImportOpen}
          gradeId={grade.id}
          gradeName={grade.name}
          syllabusId={id}
        />
      ) : null}
    </div>
  )
}
