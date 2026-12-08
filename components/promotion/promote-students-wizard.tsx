"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Layers,
  Loader2,
} from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { toast } from "@/components/ui/sonner"
import { useAcademicYears } from "@/hooks/use-academic-years"
import { usePermission } from "@/hooks/use-permission"
import { useSections } from "@/hooks/use-sections"
import {
  useApplyPromotion,
  usePromotionPathway,
  usePromotionPreview,
  useSavePromotionPathway,
} from "@/hooks/use-promotion"
import type { AcademicYear } from "@/lib/api/academic-years"
import type { PromotionAction } from "@/lib/api/promotion"
import type { Section } from "@/lib/api/sections"
import { cn } from "@/lib/utils"

type StepId = "years" | "pathway" | "sections" | "students" | "review"
type GradeOutcome = "next" | "graduate"

const STEPS: { id: StepId; label: string }[] = [
  { id: "years", label: "Years" },
  { id: "pathway", label: "Grade pathway" },
  { id: "sections", label: "Sections" },
  { id: "students", label: "Students" },
  { id: "review", label: "Review" },
]

function asYears(data: unknown): AcademicYear[] {
  const root = data as { data?: { rows?: AcademicYear[] } } | undefined
  return root?.data?.rows || []
}

function asSections(data: unknown): Section[] {
  const root = data as { data?: { rows?: Section[] }; rows?: Section[] } | undefined
  return root?.data?.rows || root?.rows || []
}

export function PromoteStudentsWizard() {
  const router = useRouter()
  const canPromote = usePermission("students:promote")
  const { data: yearsRes, isLoading: yearsLoading } = useAcademicYears()
  const { data: pathway, isLoading: pathwayLoading } = usePromotionPathway()
  const { data: sectionsRes, isLoading: sectionsLoading } = useSections()
  const savePathway = useSavePromotionPathway()
  const applyPromotion = useApplyPromotion()

  const years = asYears(yearsRes)
  const grades = pathway || []
  const sections = asSections(sectionsRes)

  const activeYear = years.find((y) => y.status === "active")
  const draftYears = years.filter((y) => y.status === "draft")

  const [step, setStep] = useState<StepId>("years")
  const [sourceYearId, setSourceYearId] = useState("")
  const [targetYearId, setTargetYearId] = useState("")
  const [orderedGradeIds, setOrderedGradeIds] = useState<string[]>([])
  const [outcomes, setOutcomes] = useState<Record<string, GradeOutcome>>({})
  const [nextGradeId, setNextGradeId] = useState<Record<string, string>>({})
  const [sectionMap, setSectionMap] = useState<Record<string, string>>({})
  const [studentActions, setStudentActions] = useState<Record<string, PromotionAction>>({})
  const [hydrated, setHydrated] = useState(false)

  const { data: preview, isLoading: previewLoading } = usePromotionPreview(
    sourceYearId || null,
  )
  const students = preview?.students || []

  useEffect(() => {
    if (!sourceYearId && activeYear?.id) setSourceYearId(activeYear.id)
    if (!targetYearId && draftYears[0]?.id) setTargetYearId(draftYears[0].id)
  }, [activeYear?.id, draftYears, sourceYearId, targetYearId])

  useEffect(() => {
    if (!grades.length || hydrated) return
    setOrderedGradeIds(grades.map((g) => g.id))
    const dest: Record<string, GradeOutcome> = {}
    const next: Record<string, string> = {}
    for (const grade of grades) {
      if (grade.nextGradeId) {
        dest[grade.id] = "next"
        next[grade.id] = grade.nextGradeId
      } else {
        dest[grade.id] = "graduate"
      }
    }
    setOutcomes(dest)
    setNextGradeId(next)
    setHydrated(true)
  }, [grades, hydrated])

  useEffect(() => {
    if (!sections.length || !orderedGradeIds.length) return
    const next: Record<string, string> = {}
    for (const section of sections) {
      if (outcomes[section.gradeId] !== "next") continue
      const targetGrade = nextGradeId[section.gradeId]
      if (!targetGrade) continue
      const match = sections.find(
        (s) =>
          s.gradeId === targetGrade &&
          s.sectionName.trim().toLowerCase() === section.sectionName.trim().toLowerCase(),
      )
      next[section.id] = match?.id || ""
    }
    setSectionMap(next)
  }, [sections, orderedGradeIds, outcomes, nextGradeId])

  useEffect(() => {
    const next: Record<string, PromotionAction> = {}
    for (const row of students) {
      next[row.enrollmentId] = row.suggestedAction
    }
    setStudentActions(next)
  }, [students])

  const sourceYear = years.find((y) => y.id === sourceYearId)
  const targetYear = years.find((y) => y.id === targetYearId)
  const gradesById = useMemo(() => new Map(grades.map((g) => [g.id, g])), [grades])
  const sectionsById = useMemo(() => new Map(sections.map((s) => [s.id, s])), [sections])
  const orderedGrades = orderedGradeIds
    .map((id) => gradesById.get(id))
    .filter((g): g is (typeof grades)[number] => Boolean(g))

  const moveGrade = (id: string, direction: -1 | 1) => {
    setOrderedGradeIds((current) => {
      const index = current.indexOf(id)
      const swapWith = index + direction
      if (index < 0 || swapWith < 0 || swapWith >= current.length) return current
      const copy = [...current]
      ;[copy[index], copy[swapWith]] = [copy[swapWith], copy[index]]
      return copy
    })
  }

  const pathwayPayload = () =>
    orderedGradeIds.map((gradeId, index) => ({
      gradeId,
      sortOrder: index,
      nextGradeId: outcomes[gradeId] === "next" ? nextGradeId[gradeId] || null : null,
    }))

  const persistPathway = async () => {
    if (!orderedGradeIds.length) return true
    try {
      await savePathway.mutateAsync(pathwayPayload())
      return true
    } catch {
      return false
    }
  }

  const counts = useMemo(() => {
    const summary = { promote: 0, repeat: 0, graduate: 0, left: 0 }
    for (const row of students) {
      const action = studentActions[row.enrollmentId] || row.suggestedAction
      summary[action] += 1
    }
    return summary
  }, [students, studentActions])

  const stepIndex = STEPS.findIndex((s) => s.id === step)
  const canContinue =
    step !== "years" || (!!sourceYearId && !!targetYearId && sourceYearId !== targetYearId)

  const goNext = async () => {
    if (!canContinue) {
      toast.error("Choose a source year and a different target year.")
      return
    }
    if (step === "pathway") {
      const saved = await persistPathway()
      if (!saved) return
    }
    const next = STEPS[stepIndex + 1]
    if (next) setStep(next.id)
  }

  const goBack = () => {
    const prev = STEPS[stepIndex - 1]
    if (prev) setStep(prev.id)
  }

  const handleApply = async () => {
    if (!sourceYearId || !targetYearId) return
    const missingSection = students.some((row) => {
      const action = studentActions[row.enrollmentId] || row.suggestedAction
      if (action !== "promote") return false
      return !sectionMap[row.sectionId]
    })
    if (missingSection) {
      toast.error("Map every promoting section before applying.")
      setStep("sections")
      return
    }

    try {
      await persistPathway()
      await applyPromotion.mutateAsync({
        sourceYearId,
        targetYearId,
        decisions: students.map((row) => {
          const action = studentActions[row.enrollmentId] || row.suggestedAction
          return {
            enrollmentId: row.enrollmentId,
            action,
            targetGradeId: action === "promote" ? nextGradeId[row.gradeId] || null : row.gradeId,
            targetSectionId:
              action === "promote"
                ? sectionMap[row.sectionId] || null
                : action === "repeat"
                  ? row.sectionId
                  : null,
          }
        }),
      })
      router.push("/students")
    } catch {
      // toast in hook
    }
  }

  if (!canPromote) {
    return (
      <div className="space-y-4">
        <Breadcrumbs
          items={[
            { label: "Academic Years", href: "/academic-years" },
            { label: "Promote students" },
          ]}
        />
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            You need the Promote students permission to open this page.
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <Breadcrumbs
        items={[
          { label: "Academic Years", href: "/academic-years" },
          { label: "Promote students" },
        ]}
      />
      <PageHeader
        title="Promote students"
        description="Set the grade order, then move this year’s students into the next year."
      >
        <Button variant="outline" asChild>
          <Link href="/academic-years">Back</Link>
        </Button>
      </PageHeader>

      <div className="flex flex-wrap gap-2">
        {STEPS.map((item, index) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setStep(item.id)}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium",
              step === item.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-muted-foreground hover:bg-muted",
            )}
          >
            <span className="tabular-nums">{index + 1}</span>
            {item.label}
          </button>
        ))}
      </div>

      {step === "years" && (
        <Card>
          <CardContent className="grid gap-4 px-4 py-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label>From (current year)</Label>
              <Select value={sourceYearId} onValueChange={setSourceYearId} disabled={yearsLoading}>
                <SelectTrigger>
                  <SelectValue placeholder="Select source year" />
                </SelectTrigger>
                <SelectContent>
                  {years.map((year) => (
                    <SelectItem key={year.id} value={year.id}>
                      {year.name}
                      {year.status === "active" ? " (active)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Into (next year)</Label>
              <Select value={targetYearId} onValueChange={setTargetYearId} disabled={yearsLoading}>
                <SelectTrigger>
                  <SelectValue placeholder="Select draft year" />
                </SelectTrigger>
                <SelectContent>
                  {years
                    .filter((year) => year.id !== sourceYearId)
                    .map((year) => (
                      <SelectItem key={year.id} value={year.id}>
                        {year.name}
                        {year.status === "draft" ? " (draft)" : ""}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {!draftYears.length && (
                <p className="text-xs text-muted-foreground">
                  Create a draft academic year first. Activation still happens separately.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {step === "pathway" && (
        <Card>
          <CardContent className="space-y-3 px-4 py-4">
            <div>
              <p className="text-sm font-medium">Grade pathway</p>
              <p className="text-xs text-muted-foreground">
                This order is saved as the school’s promotion ladder.
              </p>
            </div>
            {pathwayLoading ? (
              <p className="text-sm text-muted-foreground">Loading grades…</p>
            ) : orderedGrades.length === 0 ? (
              <p className="text-sm text-muted-foreground">Add grades in Academic Structure first.</p>
            ) : (
              <div className="overflow-hidden rounded-lg border">
                {orderedGrades.map((grade, index) => {
                  const outcome = outcomes[grade.id] || "next"
                  return (
                    <div
                      key={grade.id}
                      className="grid items-center gap-3 border-t px-3 py-2 first:border-t-0 md:grid-cols-[auto_1fr_auto_1fr]"
                    >
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          disabled={index === 0}
                          onClick={() => moveGrade(grade.id, -1)}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          disabled={index === orderedGrades.length - 1}
                          onClick={() => moveGrade(grade.id, 1)}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        <span className="w-5 text-xs tabular-nums text-muted-foreground">
                          {index + 1}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{grade.gradeName}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {grade.courseName || "Course"}
                        </p>
                      </div>
                      <ArrowRight className="hidden h-4 w-4 text-muted-foreground md:block" />
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Select
                          value={outcome}
                          onValueChange={(value) =>
                            setOutcomes((prev) => ({ ...prev, [grade.id]: value as GradeOutcome }))
                          }
                        >
                          <SelectTrigger className="h-8">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="next">Promote to</SelectItem>
                            <SelectItem value="graduate">Graduate</SelectItem>
                          </SelectContent>
                        </Select>
                        {outcome === "next" ? (
                          <Select
                            value={nextGradeId[grade.id] || ""}
                            onValueChange={(value) =>
                              setNextGradeId((prev) => ({ ...prev, [grade.id]: value }))
                            }
                          >
                            <SelectTrigger className="h-8">
                              <SelectValue placeholder="Next grade" />
                            </SelectTrigger>
                            <SelectContent>
                              {orderedGrades
                                .filter((g) => g.id !== grade.id)
                                .map((g) => (
                                  <SelectItem key={g.id} value={g.id}>
                                    {g.gradeName}
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <div className="flex h-8 items-center gap-1 text-xs text-muted-foreground">
                            <GraduationCap className="h-3.5 w-3.5" />
                            Leaves the school roll
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {step === "sections" && (
        <Card>
          <CardContent className="space-y-3 px-4 py-4">
            <div>
              <p className="text-sm font-medium">Section mapping</p>
              <p className="text-xs text-muted-foreground">
                Same section name in the next grade is selected by default.
              </p>
            </div>
            {sectionsLoading ? (
              <p className="text-sm text-muted-foreground">Loading sections…</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>From</TableHead>
                    <TableHead>To</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sections.map((section) => {
                    const fromGrade = gradesById.get(section.gradeId)
                    const outcome = outcomes[section.gradeId]
                    const targetGradeId = nextGradeId[section.gradeId]
                    const targets = sections.filter((s) => s.gradeId === targetGradeId)
                    return (
                      <TableRow key={section.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Layers className="h-3.5 w-3.5 text-muted-foreground" />
                            <span>
                              {fromGrade?.gradeName || "Grade"} · {section.sectionName}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {outcome === "graduate" ? (
                            <span className="text-sm text-muted-foreground">Graduates — no section</span>
                          ) : (
                            <Select
                              value={sectionMap[section.id] || ""}
                              onValueChange={(value) =>
                                setSectionMap((prev) => ({ ...prev, [section.id]: value }))
                              }
                            >
                              <SelectTrigger className="h-8 max-w-xs">
                                <SelectValue placeholder="Choose section" />
                              </SelectTrigger>
                              <SelectContent>
                                {targets.map((target) => (
                                  <SelectItem key={target.id} value={target.id}>
                                    {gradesById.get(target.gradeId)?.gradeName} · {target.sectionName}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {step === "students" && (
        <Card>
          <CardContent className="space-y-3 px-4 py-4">
            <div>
              <p className="text-sm font-medium">Student decisions</p>
              <p className="text-xs text-muted-foreground">
                Defaults follow the grade pathway. Change anyone who is repeating or leaving.
              </p>
            </div>
            {previewLoading ? (
              <p className="text-sm text-muted-foreground">Loading students…</p>
            ) : students.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No active enrollments in the source year.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Enrollment No.</TableHead>
                    <TableHead>Now</TableHead>
                    <TableHead>Next</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {students.map((row) => {
                    const action = studentActions[row.enrollmentId] || row.suggestedAction
                    const targetSection = sectionsById.get(sectionMap[row.sectionId] || "")
                    const targetGrade =
                      outcomes[row.gradeId] === "graduate"
                        ? null
                        : gradesById.get(nextGradeId[row.gradeId] || "")
                    return (
                      <TableRow key={row.enrollmentId}>
                        <TableCell className="font-medium">{row.studentName}</TableCell>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {row.admissionNumber || "—"}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {row.gradeName} · {row.sectionName}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {action === "graduate"
                            ? "Graduate"
                            : action === "repeat"
                              ? `${row.gradeName} · ${row.sectionName}`
                              : action === "left"
                                ? "Leaves"
                                : `${targetGrade?.gradeName || "—"} · ${targetSection?.sectionName || "—"}`}
                        </TableCell>
                        <TableCell>
                          <Select
                            value={action}
                            onValueChange={(value) =>
                              setStudentActions((prev) => ({
                                ...prev,
                                [row.enrollmentId]: value as PromotionAction,
                              }))
                            }
                          >
                            <SelectTrigger className="h-8 w-[140px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="promote">Promote</SelectItem>
                              <SelectItem value="repeat">Repeat</SelectItem>
                              <SelectItem value="graduate">Graduate</SelectItem>
                              <SelectItem value="left">Left</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {step === "review" && (
        <Card>
          <CardContent className="space-y-4 px-4 py-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <SummaryTile label="Promote" value={counts.promote} />
              <SummaryTile label="Repeat" value={counts.repeat} />
              <SummaryTile label="Graduate" value={counts.graduate} />
              <SummaryTile label="Left" value={counts.left} />
            </div>
            <div className="rounded-lg border bg-muted/30 px-3 py-3 text-sm">
              <p>
                {sourceYear?.name || "Current year"}
                <ArrowRight className="mx-2 inline h-3.5 w-3.5" />
                {targetYear?.name || "Next year"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                New enrollments are created in the target year. History stays on the old year.
                Activate the new year separately when you are ready.
              </p>
            </div>
            <Button onClick={handleApply} disabled={applyPromotion.isPending || students.length === 0}>
              {applyPromotion.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {applyPromotion.isPending ? "Applying…" : "Apply promotion"}
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={goBack} disabled={stepIndex === 0}>
          <ChevronLeft className="h-4 w-4" />
          Back
        </Button>
        {step !== "review" && (
          <Button onClick={goNext} disabled={!canContinue || savePathway.isPending}>
            {savePathway.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Continue
            <ChevronRight className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  )
}

function SummaryTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold tabular-nums">{value}</p>
    </div>
  )
}
