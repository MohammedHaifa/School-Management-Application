"use client"

import { Suspense, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { motion } from "framer-motion"
import { format } from "date-fns"
import {
  BookOpen,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { useAcademicYears, useActiveAcademicYear } from "@/hooks/use-academic-years"
import {
  useDiaryEntries,
  useDeleteDiaryEntry,
  useUpdateDiaryEntry,
} from "@/hooks/use-diary"
import { usePermission } from "@/hooks/use-permission"
import type { AcademicYear } from "@/lib/api/academic-years"
import type { DiaryEntry } from "@/lib/api/diary"
import { cn } from "@/lib/utils"

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

function addDaysIso(iso: string, n: number) {
  const d = new Date(iso + "T12:00:00")
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

function DiaryListPageInner() {
  const router = useRouter()
  const search = useSearchParams()
  const canWrite = usePermission("diary:write")
  const { data: yearsRes } = useAcademicYears()
  const { data: activeRes } = useActiveAcademicYear()
  const years: AcademicYear[] = yearsRes?.data?.rows || yearsRes?.data || []
  const activeYear = activeRes?.data

  const [academicYearId, setAcademicYearId] = useState(search.get("academicYearId") || "")
  const [courseId, setCourseId] = useState(search.get("courseId") || "")
  const [gradeId, setGradeId] = useState(search.get("gradeId") || "")
  const [sectionId, setSectionId] = useState(search.get("sectionId") || "")
  const [entryDate, setEntryDate] = useState(search.get("entryDate") || todayIso())

  const resolvedAyId = academicYearId || activeYear?.id || years[0]?.id || ""
  const selectedYear = years.find((y) => y.id === resolvedAyId) || activeYear
  const yearStart = selectedYear?.startDate ? String(selectedYear.startDate).slice(0, 10) : undefined
  const yearEnd = selectedYear?.endDate ? String(selectedYear.endDate).slice(0, 10) : undefined

  const clampToYear = (iso: string) => {
    if (yearStart && iso < yearStart) return yearStart
    if (yearEnd && iso > yearEnd) return yearEnd
    return iso
  }

  const filters = useMemo(() => {
    if (!resolvedAyId || !sectionId) return undefined
    return {
      academicYearId: resolvedAyId,
      sectionId,
      entryDate,
    }
  }, [resolvedAyId, sectionId, entryDate])

  const { data: entriesData, isLoading } = useDiaryEntries(filters)
  const entries: DiaryEntry[] = entriesData ?? []
  const recentFilters = useMemo(() => {
    if (!resolvedAyId || !sectionId) return undefined
    return { academicYearId: resolvedAyId, sectionId, limit: "1" }
  }, [resolvedAyId, sectionId])
  const { data: latestEntries } = useDiaryEntries(recentFilters)
  const latestDate = latestEntries?.[0]?.entryDate
    ? String(latestEntries[0].entryDate).slice(0, 10)
    : ""
  const deleteEntry = useDeleteDiaryEntry()
  const updateEntry = useUpdateDiaryEntry()

  const newEntryHref = () => {
    const q = new URLSearchParams()
    if (resolvedAyId) q.set("academicYearId", resolvedAyId)
    if (courseId) q.set("courseId", courseId)
    if (gradeId) q.set("gradeId", gradeId)
    if (sectionId) q.set("sectionId", sectionId)
    if (entryDate) q.set("entryDate", entryDate)
    const qs = q.toString()
    return qs ? `/diary/new?${qs}` : "/diary/new"
  }

  const columns = [
    { field: "type", headerName: "Type" },
    { field: "subject", headerName: "Subject" },
    { field: "title", headerName: "Title" },
    { field: "status", headerName: "Status" },
    { field: "acks", headerName: "Parent acks" },
    { field: "updatedAt", headerName: "Updated" },
  ]

  const typeBadge = (type: string) => {
    const map: Record<string, string> = {
      homework: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
      classwork: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
      remark: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
      general: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
    }
    return (
      <Badge variant="secondary" className={cn("capitalize", map[type])}>
        {type}
      </Badge>
    )
  }

  return (
    <>
      <Breadcrumbs items={[{ label: "Student Diary" }]} />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6"
      >
        <PageHeader
          title="Student Diary"
          description="Daily homework, classwork & remarks. Tag syllabus chapters and topics so weekly milestones can track what was taught."
        >
          {canWrite ? (
            <Button onClick={() => router.push(newEntryHref())}>
              <Plus className="mr-2 h-4 w-4" />
              Add entry
            </Button>
          ) : null}
        </PageHeader>

        <Card>
          <CardContent className="pt-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Academic year</label>
                <Select value={resolvedAyId} onValueChange={setAcademicYearId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select year" />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((y) => (
                      <SelectItem key={y.id} value={y.id}>
                        {y.name}
                        {y.status === "active" ? " (active)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-3">
                <HierarchicalFilter
                  filters={["courses", "grades", "sections"]}
                  values={{ courseId, gradeId, sectionId }}
                  onChange={(v) => {
                    setCourseId(v.courseId || "")
                    setGradeId(v.gradeId || "")
                    setSectionId(v.sectionId || "")
                  }}
                  labels={{
                    courseId: "Course",
                    gradeId: "Grade",
                    sectionId: "Section",
                  }}
                  compact
                />
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-2">
                <label className="text-sm font-medium">Date</label>
                <Input
                  type="date"
                  value={entryDate}
                  min={yearStart}
                  max={yearEnd}
                  onChange={(e) => setEntryDate(clampToYear(e.target.value))}
                  className="w-[180px]"
                />
              </div>
              <div className="flex gap-2 pb-0.5">
                <Button
                  type="button"
                  size="sm"
                  variant={entryDate === addDaysIso(todayIso(), -1) ? "default" : "outline"}
                  onClick={() => setEntryDate(clampToYear(addDaysIso(todayIso(), -1)))}
                >
                  Yesterday
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={entryDate === todayIso() ? "default" : "outline"}
                  onClick={() => setEntryDate(clampToYear(todayIso()))}
                >
                  Today
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={entryDate === addDaysIso(todayIso(), 1) ? "default" : "outline"}
                  onClick={() => setEntryDate(clampToYear(addDaysIso(todayIso(), 1)))}
                >
                  Tomorrow
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {!sectionId ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Select a section to view or add diary entries for that day.
            </CardContent>
          </Card>
        ) : !isLoading && entries.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center py-12 text-center">
              <p className="text-sm font-medium">No diary entries on {format(new Date(entryDate + "T12:00:00"), "d MMM yyyy")}</p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                This page shows one day at a time. Entries are already posted on other dates — try Yesterday or open the latest day.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setEntryDate(clampToYear(addDaysIso(todayIso(), -1)))}
                >
                  Yesterday
                </Button>
                {latestDate && latestDate !== entryDate ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setEntryDate(clampToYear(latestDate))}
                  >
                    Latest ({format(new Date(latestDate + "T12:00:00"), "d MMM")})
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ) : (
          <DynamicDataTable
            data={entries}
            apiColumns={columns}
            isLoading={isLoading}
            idField="id"
            searchPlaceholder="Search diary…"
            renderCell={({
              row,
              field,
            }: {
              row: DiaryEntry
              field: string
              value: unknown
            }) => {
              if (field === "type") return typeBadge(row.type)
              if (field === "subject") {
                return (
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500/20 to-sky-500/10">
                      <BookOpen className="h-4 w-4 text-sky-600" />
                    </div>
                    <span className="font-medium">
                      {row.subject?.subjectName || "Class-level"}
                    </span>
                  </div>
                )
              }
              if (field === "title") {
                const tags = [
                  ...(row.units || []).map((u) => u.title).filter(Boolean),
                  ...(row.topics || []).map((t) => t.title).filter(Boolean),
                ]
                return (
                  <div className="min-w-0 max-w-xs">
                    <p className="font-medium truncate">{row.title}</p>
                    {row.body && (
                      <p className="text-xs text-muted-foreground truncate">{row.body}</p>
                    )}
                    {tags.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {tags.slice(0, 4).map((label) => (
                          <Badge
                            key={label as string}
                            variant="secondary"
                            className="text-[10px] font-normal"
                          >
                            {label}
                          </Badge>
                        ))}
                        {tags.length > 4 && (
                          <span className="text-[10px] text-muted-foreground">
                            +{tags.length - 4}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )
              }
              if (field === "status") {
                return (
                  <Badge variant={row.status === "published" ? "default" : "outline"}>
                    {row.status === "published" ? "Published" : "Draft"}
                  </Badge>
                )
              }
              if (field === "acks") {
                if (row.status !== "published" || !row.ackStats) {
                  return <span className="text-muted-foreground text-sm">—</span>
                }
                const { seen, done, roster } = row.ackStats
                return (
                  <div className="text-xs text-muted-foreground space-y-0.5">
                    <div>
                      Seen <span className="font-semibold text-foreground">{seen}/{roster}</span>
                    </div>
                    <div>
                      Done <span className="font-semibold text-foreground">{done}/{roster}</span>
                    </div>
                  </div>
                )
              }
              if (field === "updatedAt") {
                return (
                  <span className="text-sm text-muted-foreground">
                    {format(new Date(row.updatedAt), "MMM d, yyyy")}
                  </span>
                )
              }
              return undefined
            }}
            renderActions={(row: DiaryEntry) =>
              canWrite ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => router.push(`/diary/${row.id}/edit`)}
                    >
                      <Pencil className="mr-2 h-4 w-4" />
                      Edit
                    </DropdownMenuItem>
                    {row.status === "draft" ? (
                      <DropdownMenuItem
                        onClick={() =>
                          updateEntry.mutate({
                            id: row.id,
                            data: { status: "published" },
                          })
                        }
                      >
                        Publish
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem
                        onClick={() =>
                          updateEntry.mutate({
                            id: row.id,
                            data: { status: "draft" },
                          })
                        }
                      >
                        Unpublish
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() => {
                        if (confirm("Delete this diary entry?")) {
                          deleteEntry.mutate(row.id)
                        }
                      }}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null
            }
          />
        )}
      </motion.div>
    </>
  )
}

export default function DiaryListPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <DiaryListPageInner />
    </Suspense>
  )
}
