"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useCreateLearnBook, useLearnBoards } from "@/hooks/use-learn-catalog"
import { usePlatformSyllabi, usePlatformSyllabus } from "@/hooks/use-platform-syllabus"
import { learnCatalogApi } from "@/lib/api/learn"
import { ApiError } from "@/lib/api/client"
import { boardSlugFromSyllabusName } from "@/lib/backend/modules/learn/board-from-syllabus.js"

function gradeNumberFromName(name: string) {
  const digits = String(name || "").match(/\b(\d{1,2})\b/)
  if (!digits) return null
  const n = Number(digits[1])
  if (n >= 7 && n <= 12) return n
  return null
}

export function CreateBookDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const syllabi = usePlatformSyllabi()
  const boards = useLearnBoards()
  const create = useCreateLearnBook()
  const [syllabusId, setSyllabusId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [subjectId, setSubjectId] = useState("")

  const syllabusDetail = usePlatformSyllabus(syllabusId || undefined)
  const grades = syllabusDetail.data?.grades ?? []
  const selectedGrade = grades.find((g) => g.id === gradeId)
  const subjects = selectedGrade?.subjects ?? []
  const selectedSubject = subjects.find((s) => s.id === subjectId)
  const selectedSyllabus = (syllabi.data || []).find((row) => row.id === syllabusId)

  const learnableGrades = useMemo(
    () =>
      grades.map((grade) => ({
        ...grade,
        learnGrade: gradeNumberFromName(grade.name),
      })),
    [grades],
  )

  useEffect(() => {
    if (!open) {
      setSyllabusId("")
      setGradeId("")
      setSubjectId("")
    }
  }, [open])

  const canCreate =
    Boolean(selectedSyllabus && selectedGrade && selectedSubject) &&
    gradeNumberFromName(selectedGrade.name) != null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-3 p-4 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add textbook</DialogTitle>
        </DialogHeader>
        <div className="grid gap-2">
          {(syllabi.data || []).length === 0 && !syllabi.isLoading ? (
            <p className="text-xs text-muted-foreground">
              Add a board, grades, and subjects on{" "}
              <Link href="/curriculum" className="text-primary underline">
                Curriculum
              </Link>{" "}
              first.
            </p>
          ) : null}

          <div className="grid grid-cols-3 gap-2">
            <div className="grid gap-1">
              <Label className="text-xs">Board</Label>
              <Select
                value={syllabusId || undefined}
                onValueChange={(value) => {
                  setSyllabusId(value)
                  setGradeId("")
                  setSubjectId("")
                }}
                disabled={syllabi.isLoading || (syllabi.data || []).length === 0}
              >
                <SelectTrigger className="h-8">
                  <SelectValue placeholder={syllabi.isLoading ? "Loading…" : "Board"} />
                </SelectTrigger>
                <SelectContent>
                  {(syllabi.data || []).map((row) => (
                    <SelectItem key={row.id} value={row.id}>
                      {row.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Grade</Label>
              <Select
                value={gradeId || undefined}
                onValueChange={(value) => {
                  setGradeId(value)
                  setSubjectId("")
                }}
                disabled={!syllabusId || syllabusDetail.isLoading}
              >
                <SelectTrigger className="h-8">
                  <SelectValue placeholder={!syllabusId ? "Board first" : "Grade"} />
                </SelectTrigger>
                <SelectContent>
                  {learnableGrades.map((grade) => (
                    <SelectItem key={grade.id} value={grade.id} disabled={grade.learnGrade == null}>
                      {grade.name}
                      {grade.learnGrade == null ? " (7–12)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1">
              <Label className="text-xs">Subject</Label>
              <Select
                value={subjectId || undefined}
                onValueChange={setSubjectId}
                disabled={!gradeId}
              >
                <SelectTrigger className="h-8">
                  <SelectValue placeholder={!gradeId ? "Grade first" : "Subject"} />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map((subject) => (
                    <SelectItem key={subject.id} value={subject.id}>
                      {subject.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={create.isPending || !canCreate}
            onClick={async () => {
              if (!selectedSyllabus || !selectedGrade || !selectedSubject) return
              const board = boardSlugFromSyllabusName(selectedSyllabus.name)
              const grade = gradeNumberFromName(selectedGrade.name)
              if (!board || grade == null) return
              const existing = (boards.data || []).some((row) => row.slug === board)
              if (!existing) {
                try {
                  await learnCatalogApi.createBoard({ slug: board, name: selectedSyllabus.name })
                } catch (error) {
                  const duplicate =
                    error instanceof ApiError &&
                    (error.status === 409 || /already exists|DUPLICATE_BOARD/i.test(error.message))
                  if (!duplicate) throw error
                }
              }
              await create.mutateAsync({
                board,
                grade,
                subject: selectedSubject.name,
                title: selectedSubject.name,
                edition: "",
                language: "en",
              })
              onOpenChange(false)
            }}
          >
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
