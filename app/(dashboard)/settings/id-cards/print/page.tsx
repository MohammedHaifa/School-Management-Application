"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { CreditCard, Download, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { ForbiddenPage } from "@/components/shared/forbidden-page"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { idCardPrintApi, type IdCardPhotoIssue, type IdCardPrintRoster, type IdCardPrintStudent } from "@/lib/api/id-card-print"
import { canStaffPrintIdCards, idCardCheckedDownload, idCardInitialCheckedIds } from "@/lib/print/id-card"
import { usePermissionStore } from "@/stores/permission-store"

const NO_STUDENTS: IdCardPrintStudent[] = []

interface PrintSelection {
  courseId: string
  gradeId: string
  sectionId: string
  enrollmentId: string
}

function issueLine(issue: IdCardPhotoIssue) {
  return [issue.classSection, issue.rollNumber ? `Roll ${issue.rollNumber}` : ""]
    .filter(Boolean)
    .join(" · ")
}

function studentMeta(student: Pick<IdCardPrintStudent, "classSection" | "rollNumber">) {
  return [student.classSection, student.rollNumber ? `Roll ${student.rollNumber}` : ""].filter(Boolean).join(" · ")
}

function PrintIdCardsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const permissions = usePermissionStore((s) => s.permissions)
  const canDesign = usePermissionStore((s) => s.hasPermission("settings:read"))
  const allowed = canStaffPrintIdCards(permissions)

  const [selection, setSelection] = useState<PrintSelection>(() => ({
    courseId: searchParams.get("courseId") || "",
    gradeId: searchParams.get("gradeId") || "",
    sectionId: searchParams.get("sectionId") || "",
    enrollmentId: searchParams.get("enrollmentId") || "",
  }))
  const [roster, setRoster] = useState<IdCardPrintRoster | null>(null)
  const [rosterError, setRosterError] = useState("")
  const [loadingRoster, setLoadingRoster] = useState(() => Boolean(searchParams.get("enrollmentId") && !searchParams.get("gradeId")))
  const [downloading, setDownloading] = useState(false)
  const [failed, setFailed] = useState<IdCardPhotoIssue[]>([])
  const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    const params = new URLSearchParams()
    if (selection.courseId) params.set("courseId", selection.courseId)
    if (selection.gradeId) params.set("gradeId", selection.gradeId)
    if (selection.sectionId) params.set("sectionId", selection.sectionId)
    if (selection.enrollmentId) params.set("enrollmentId", selection.enrollmentId)
    const next = params.toString()
    if (next === searchParams.toString()) return
    router.replace(next ? `/settings/id-cards/print?${next}` : "/settings/id-cards/print", { scroll: false })
  }, [router, searchParams, selection])

  useEffect(() => {
    if (!selection.enrollmentId || (selection.gradeId && selection.sectionId)) return
    let cancelled = false
    setLoadingRoster(true)
    setRosterError("")
    idCardPrintApi
      .roster({ enrollmentId: selection.enrollmentId })
      .then((data) => {
        if (cancelled) return
        if (!data.gradeId || !data.sectionId) {
          setRoster(null)
          setCheckedIds(new Set())
          setRosterError("That student is not on the active roster.")
          setLoadingRoster(false)
          return
        }
        setSelection((current) => {
          if (current.enrollmentId !== selection.enrollmentId) return current
          if (current.gradeId && current.sectionId) return current
          return {
            ...current,
            courseId: data.courseId || current.courseId,
            gradeId: data.gradeId,
            sectionId: data.sectionId,
          }
        })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setRoster(null)
        setCheckedIds(new Set())
        setRosterError(error instanceof Error ? error.message : "Could not load this student")
        setLoadingRoster(false)
      })
    return () => {
      cancelled = true
    }
  }, [selection.enrollmentId, selection.gradeId, selection.sectionId])

  useEffect(() => {
    if (!selection.gradeId) {
      if (!selection.enrollmentId) {
        setRoster(null)
        setCheckedIds(new Set())
        setLoadingRoster(false)
      }
      return
    }
    let cancelled = false
    setLoadingRoster(true)
    setRosterError("")
    setFailed([])
    const presetId = selection.enrollmentId
    idCardPrintApi
      .roster({
        gradeId: selection.gradeId,
        ...(selection.sectionId ? { sectionId: selection.sectionId } : {}),
      })
      .then((data) => {
        if (cancelled) return
        setRoster(data)
        setCheckedIds(new Set(idCardInitialCheckedIds(data.students, presetId)))
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setRoster(null)
        setCheckedIds(new Set())
        setRosterError(error instanceof Error ? error.message : "Could not load the roster")
      })
      .finally(() => {
        if (!cancelled) setLoadingRoster(false)
      })
    return () => {
      cancelled = true
    }
  }, [selection.enrollmentId, selection.gradeId, selection.sectionId])

  const students = roster?.students ?? NO_STUDENTS
  const downloadPlan = useMemo(
    () =>
      idCardCheckedDownload({
        gradeId: selection.gradeId,
        sectionId: selection.sectionId,
        gradeName: roster?.gradeName,
        rosterFileName: roster?.fileName,
        students,
        selectedIds: checkedIds,
      }),
    [checkedIds, roster?.fileName, roster?.gradeName, selection.gradeId, selection.sectionId, students],
  )
  const selected = downloadPlan.selected
  const missing = selected.filter((student) => !student.hasPhoto)
  const allChecked = students.length > 0 && selected.length === students.length
  const headerChecked = selected.length === 0 ? false : allChecked ? true : "indeterminate"
  const canDownload = Boolean(downloadPlan.query) && !loadingRoster && !downloading

  const setAllChecked = (on: boolean) => {
    setCheckedIds(new Set(on ? students.map((student) => student.enrollmentId) : []))
    setFailed([])
  }

  const setStudentChecked = (enrollmentId: string, on: boolean) => {
    setCheckedIds((current) => {
      const next = new Set(current)
      if (on) next.add(enrollmentId)
      else next.delete(enrollmentId)
      return next
    })
    setFailed([])
  }

  const handleDownload = async () => {
    if (!downloadPlan.query || !canDownload) return
    try {
      setDownloading(true)
      const result = await idCardPrintApi.download(downloadPlan.query)
      setFailed(result.failed || [])
      toast.success(
        result.failed?.length
          ? `Downloaded ${result.fileName}. Some photos could not be loaded.`
          : `Downloaded ${result.fileName}`,
      )
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Could not download ID cards")
    } finally {
      setDownloading(false)
    }
  }

  if (!allowed) return <ForbiddenPage />

  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={
          canDesign
            ? [
                { label: "System Grouping", href: "/settings" },
                { label: "ID cards", href: "/settings/id-cards" },
                { label: "Print" },
              ]
            : [{ label: "Print ID cards" }]
        }
      />
      <PageHeader
        title="Print ID cards"
        description="Download one PDF for the printer. Choose a grade or one section, then check the students who should be on the file."
      >
        {canDesign ? (
          <Button variant="outline" asChild>
            <Link href="/settings/id-cards">Card design</Link>
          </Button>
        ) : null}
      </PageHeader>

      <Card>
        <CardHeader className="border-b">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-100 to-cyan-100 text-sky-700 ring-1 ring-sky-200/70">
              <CreditCard className="h-[18px] w-[18px]" />
            </div>
            <div>
              <CardTitle className="text-base">Who to print</CardTitle>
              <CardDescription className="mt-1 text-xs">
                Course and grade are required. Whole grade loads every section in that grade. Everyone starts checked. Clear a box to leave that student off the file.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <HierarchicalFilter
            filters={["courses", "grades", "sections"]}
            values={{
              courseId: selection.courseId || undefined,
              gradeId: selection.gradeId || undefined,
              sectionId: selection.sectionId || undefined,
            }}
            onChange={(values) => {
              const courseId = values.courseId || ""
              const gradeId = values.gradeId || ""
              const sectionId = values.sectionId || ""
              const classChanged =
                courseId !== selection.courseId ||
                gradeId !== selection.gradeId ||
                sectionId !== selection.sectionId
              setSelection((current) => {
                const changed =
                  courseId !== current.courseId || gradeId !== current.gradeId || sectionId !== current.sectionId
                if (!changed) return current
                return { courseId, gradeId, sectionId, enrollmentId: "" }
              })
              if (!classChanged) return
              if (!gradeId) {
                setRoster(null)
                setRosterError("")
                setCheckedIds(new Set())
                setLoadingRoster(false)
              } else {
                setLoadingRoster(true)
              }
              setFailed([])
            }}
            required={{ courseId: true, gradeId: true }}
            labels={{ sectionId: "Section" }}
            sectionAllLabel="Whole grade"
            persistFilters={false}
            autoSelectFirst={false}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b">
          <CardTitle className="text-base">Printer file</CardTitle>
          <CardDescription className="mt-1 text-xs">
            Print on A4 at actual size, double-sided, and flip on the long edge. Cut on the marks. One student uses the same 8-up sheet, with only the first card filled.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          {loadingRoster ? (
            <div className="flex min-h-24 items-center text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading roster…
            </div>
          ) : rosterError ? (
            <p className="text-sm text-destructive">{rosterError}</p>
          ) : !selection.gradeId ? (
            <p className="text-sm text-muted-foreground">Choose a course and grade to see who will be on the file.</p>
          ) : students.length === 0 ? (
            <p className="text-sm text-muted-foreground">No active students in this class.</p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">
                    {selected.length} {selected.length === 1 ? "card" : "cards"}
                    {downloadPlan.fileName ? (
                      <span className="font-normal text-muted-foreground"> · {downloadPlan.fileName}</span>
                    ) : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {selected.length === 0
                      ? "Check at least one student to download."
                      : missing.length
                        ? `${missing.length} ${missing.length === 1 ? "student has" : "students have"} no passport photo. Those cards print with initials.`
                        : "Every checked student has a passport photo on record."}
                  </p>
                </div>
                <Button type="button" disabled={!canDownload} onClick={handleDownload}>
                  {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  {downloading ? "Preparing…" : missing.length ? "Download anyway" : "Download PDF"}
                </Button>
              </div>

              <div className="max-h-72 overflow-y-auto rounded-lg border">
                <div className="sticky top-0 z-10 flex items-center gap-3 border-b bg-card px-3 py-2">
                  <Checkbox
                    id="id-card-select-all"
                    checked={headerChecked}
                    disabled={downloading}
                    onCheckedChange={(value) => setAllChecked(value === true)}
                    aria-label="Select all students"
                  />
                  <Label htmlFor="id-card-select-all" className="cursor-pointer text-sm font-medium">
                    {selected.length} of {students.length} selected
                  </Label>
                </div>
                <ul className="divide-y">
                  {students.map((student) => {
                    const checked = checkedIds.has(student.enrollmentId)
                    const inputId = `id-card-student-${student.enrollmentId}`
                    return (
                      <li key={student.enrollmentId} className="flex items-center gap-3 px-3 py-2 text-sm">
                        <Checkbox
                          id={inputId}
                          checked={checked}
                          disabled={downloading}
                          onCheckedChange={(value) => setStudentChecked(student.enrollmentId, value === true)}
                          aria-label={`Include ${student.fullName}`}
                        />
                        <label htmlFor={inputId} className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3">
                          <span className={`min-w-0 truncate font-medium ${checked ? "" : "text-muted-foreground"}`}>
                            {student.fullName}
                          </span>
                          <span className="shrink-0 text-muted-foreground">{studentMeta(student)}</span>
                        </label>
                      </li>
                    )
                  })}
                </ul>
              </div>

              {missing.length ? (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">No passport photo</h3>
                  <ul className="divide-y rounded-lg border border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/20">
                    {missing.map((student) => (
                      <li key={student.enrollmentId} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                        <span className="font-medium">{student.fullName}</span>
                        <span className="text-muted-foreground">{studentMeta(student)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}

          {failed.length ? (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Photos that did not load</h3>
              <p className="text-xs text-muted-foreground">
                The PDF downloaded. These cards use initials because the photo could not be placed.
              </p>
              <ul className="divide-y rounded-lg border border-destructive/30 bg-destructive/5">
                {failed.map((issue) => (
                  <li key={`${issue.name}-${issue.rollNumber}-${issue.classSection}`} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span className="font-medium">{issue.name}</span>
                    <span className="text-muted-foreground">
                      {[issueLine(issue), issue.reason].filter(Boolean).join(" · ")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}

export default function PrintIdCardsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading print page…</p>}>
      <PrintIdCardsContent />
    </Suspense>
  )
}
