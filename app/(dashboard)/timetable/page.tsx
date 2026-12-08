"use client"

import { useState, useMemo, useCallback } from "react"
import { motion } from "framer-motion"
import {
  CalendarClock,
  Plus,
  Loader2,
  LayoutTemplate,
  Copy,
  Pencil,
  Upload,
} from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { DownloadPdfButton } from "@/components/print/download-pdf-button"
import { printDocumentsApi } from "@/lib/api/print-documents"
import { Card, CardContent } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"

import { useTimetableGrid, useDeleteTimetableEntry, useCopyTimetableDay } from "@/hooks/use-timetable-entries"
import { useAcademicYears } from "@/hooks/use-academic-years"
import { useSections } from "@/hooks/use-sections"
import { useTimetablePeriods } from "@/hooks/use-timetable-periods"
import { useTimetableStructures } from "@/hooks/use-timetable-structures"

import Link from "next/link"
import { toast } from "@/components/ui/sonner"
import { CreateTimetableEntryDialog } from "@/components/timetable/create-timetable-entry-dialog"
import { EditTimetableStructureDialog } from "@/components/timetable-structures/edit-timetable-structure-dialog"
import { TimetableWeekGrid } from "@/components/timetable/timetable-week-grid"
import { usePermissionStore } from "@/stores/permission-store"
import type { TimetableEntry } from "@/lib/api/timetable-entries"
import { format } from "date-fns"

export default function TimetablePage() {
  const { data: sectionsData } = useSections()
  const { data: academicYearsData, isLoading: academicYearsLoading } = useAcademicYears()
  const { data: structuresData } = useTimetableStructures()
  const deleteEntry = useDeleteTimetableEntry()
  const copyDay = useCopyTimetableDay()
  const [copyingDayOfWeek, setCopyingDayOfWeek] = useState<number | null>(null)

  const [selectedSectionId, setSelectedSectionId] = useState<string>("")
  const [selectedCourseId, setSelectedCourseId] = useState<string>("")
  const [selectedGradeId, setSelectedGradeId] = useState<string>("")
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState<string>("")
  const [selectedStructureId, setSelectedStructureId] = useState<string>("")
  const [userChangedStructure, setUserChangedStructure] = useState(false)

  const canImportTimetable = usePermissionStore((state) => state.hasPermission("timetable:write"))
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editStructureOpen, setEditStructureOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<TimetableEntry | null>(null)
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("")
  const [selectedDayOfWeek, setSelectedDayOfWeek] = useState<number>(0)

  const sections: any[] = ((sectionsData as any)?.data?.rows as any[]) || (sectionsData as unknown as any[]) || []
  const academicYears: any[] = ((academicYearsData as any)?.data?.rows as any[]) || (academicYearsData as unknown as any[]) || []
  const structures: any[] = (structuresData as any[]) || []

  const activeAcademicYear = useMemo(() => {
    return academicYears.find((y: any) => y.status === "active")
  }, [academicYears])

  useMemo(() => {
    if (!selectedAcademicYearId && activeAcademicYear) {
      setSelectedAcademicYearId(activeAcademicYear.id)
    }
  }, [activeAcademicYear, selectedAcademicYearId])

  const selectedSection = useMemo(() => {
    return sections.find((s: any) => s.id === selectedSectionId)
  }, [sections, selectedSectionId])

  useMemo(() => {
    if (selectedSection?.structureId && !userChangedStructure) {
      setSelectedStructureId(selectedSection.structureId)
    } else if (!selectedSection?.structureId && !userChangedStructure) {
      setSelectedStructureId("")
    }
  }, [selectedSection, userChangedStructure])

  const effectiveStructureId = selectedStructureId || selectedSection?.structureId || ""

  const structureFilter = effectiveStructureId ? { structureId: effectiveStructureId } : undefined
  const { data: periodsData } = useTimetablePeriods(structureFilter)
  const periods = useMemo(() => {
    const p = periodsData || []
    return [...p].sort((a: any, b: any) => a.sortOrder - b.sortOrder)
  }, [periodsData])

  const { data: gridData, isLoading: gridLoading } = useTimetableGrid(
    selectedSectionId || null,
    selectedAcademicYearId || null,
  )

  const entries: TimetableEntry[] = useMemo(() => {
    return Array.isArray(gridData) ? gridData : []
  }, [gridData])

  const handleDeleteEntry = async (entry: TimetableEntry) => {
    try {
      await deleteEntry.mutateAsync(entry.id)
      // Success toast comes from the mutation
    } catch {
      // Error toast comes from the mutation
    }
  }

  const handleEditEntry = (entry: TimetableEntry) => {
    setEditingEntry(entry)
    setCreateDialogOpen(true)
  }

  const handleCreateEntry = () => {
    setEditingEntry(null)
    setSelectedPeriodId("")
    setSelectedDayOfWeek(0)
    setCreateDialogOpen(true)
  }

  const handleStructureChange = useCallback((value: string) => {
    setUserChangedStructure(true)
    setSelectedStructureId(value)
  }, [])

  const handleCopyFromMonday = useCallback(
    async (targetDayOfWeek: number) => {
      if (!selectedSectionId || !selectedAcademicYearId) return
      setCopyingDayOfWeek(targetDayOfWeek)
      try {
        const response = await copyDay.mutateAsync({
          sectionId: selectedSectionId,
          academicYearId: selectedAcademicYearId,
          sourceDayOfWeek: 0,
          targetDayOfWeek,
        })
        toast.success(response.message || "Copied Monday periods to the selected day")
      } catch {
        // Error toast comes from the mutation
      } finally {
        setCopyingDayOfWeek(null)
      }
    },
    [copyDay, selectedAcademicYearId, selectedSectionId],
  )

  const handleCopyMondayToRemaining = useCallback(async () => {
    if (!selectedSectionId || !selectedAcademicYearId) return
    const remainingDays = [1, 2, 3, 4, 5]
    setCopyingDayOfWeek(-1)
    try {
      let copied = 0
      for (const day of remainingDays) {
        setCopyingDayOfWeek(day)
        const response = await copyDay.mutateAsync({
          sectionId: selectedSectionId,
          academicYearId: selectedAcademicYearId,
          sourceDayOfWeek: 0,
          targetDayOfWeek: day,
        })
        copied += response.data?.created?.length ?? 0
      }
      toast.success(
        copied > 0
          ? `Copied Monday periods to the remaining days (${copied} new ${copied === 1 ? "entry" : "entries"}).`
          : "Remaining days already have Monday's periods filled.",
      )
    } catch {
      // Error toast comes from the mutation
    } finally {
      setCopyingDayOfWeek(null)
    }
  }, [copyDay, selectedAcademicYearId, selectedSectionId])

  const selectedAcademicYear = useMemo(() => {
    return academicYears.find((y: any) => y.id === selectedAcademicYearId)
  }, [academicYears, selectedAcademicYearId])

  const selectedStructure = useMemo(() => {
    return structures.find((s: any) => s.id === effectiveStructureId)
  }, [structures, effectiveStructureId])

  return (
    <>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Timetable"
          description="Visual timetable grid — assign subjects and teachers to periods for each day of the week"
        >
          <div className="flex flex-wrap gap-2">
            <DownloadPdfButton
              disabled={!selectedSectionId || !selectedAcademicYearId}
              onDownload={() =>
                printDocumentsApi.timetable(
                  selectedSectionId,
                  selectedAcademicYearId,
                  effectiveStructureId || undefined,
                )
              }
            />
            <Button
              variant="outline"
              onClick={handleCopyMondayToRemaining}
              disabled={!selectedSectionId || !selectedAcademicYearId || copyingDayOfWeek !== null}
            >
              {copyingDayOfWeek !== null ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Copy className="mr-2 h-4 w-4" />
              )}
              Copy Monday to remaining days
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (!selectedStructure) {
                  toast.error("Select a timetable structure first.")
                  return
                }
                setEditStructureOpen(true)
              }}
            >
              <Pencil className="mr-2 h-4 w-4" />
              Edit timetable
            </Button>
            {canImportTimetable ? (
              <Button variant="outline" asChild>
                <Link
                  href={
                    selectedAcademicYearId
                      ? `/timetable/import?academicYearId=${encodeURIComponent(selectedAcademicYearId)}`
                      : "/timetable/import"
                  }
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Import timetable
                </Link>
              </Button>
            ) : null}
            <Button onClick={handleCreateEntry} disabled={!selectedSectionId || !selectedAcademicYearId}>
              <Plus className="mr-2 h-4 w-4" />
              Add Entry
            </Button>
          </div>
        </PageHeader>

        <Card>
          <CardContent className="space-y-4 pt-6">
            {/* Shared hierarchical course → grade → section filter (no parallel dropdowns) */}
            <HierarchicalFilter
              filters={["courses", "grades", "sections"]}
              values={{
                courseId: selectedCourseId,
                gradeId: selectedGradeId,
                sectionId: selectedSectionId,
              }}
              onChange={(values) => {
                setSelectedCourseId(values.courseId || "")
                setSelectedGradeId(values.gradeId || "")
                if ((values.sectionId || "") !== selectedSectionId) {
                  setUserChangedStructure(false)
                }
                setSelectedSectionId(values.sectionId || "")
              }}
              labels={{
                courseId: "Course",
                gradeId: "Grade",
                sectionId: "Section",
              }}
              compact
              persistFilters
            />

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">Academic Year</label>
                <Select value={selectedAcademicYearId} onValueChange={setSelectedAcademicYearId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select academic year" />
                  </SelectTrigger>
                  <SelectContent>
                    {academicYears.map((y: any) => (
                      <SelectItem key={y.id} value={y.id}>
                        {y.name} {y.status === "active" ? "(Active)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedAcademicYear && (
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(selectedAcademicYear.startDate), "MMM d, yyyy")} –{" "}
                    {format(new Date(selectedAcademicYear.endDate), "MMM d, yyyy")}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-sm font-medium">
                  <LayoutTemplate className="h-3.5 w-3.5 text-muted-foreground" />
                  Timetable Structure
                </label>
                <Select
                  value={effectiveStructureId}
                  onValueChange={handleStructureChange}
                  disabled={!selectedSectionId}
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={
                        selectedSectionId ? "Select structure" : "Select a section first"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {structures.map((s: any) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                        {selectedSection?.structureId === s.id ? " (Section default)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedStructure && (
                  <p className="text-xs text-muted-foreground">
                    Structure: <span className="font-medium">{selectedStructure.name}</span>
                    {selectedSection?.structureId === effectiveStructureId &&
                    selectedSection?.structureId
                      ? " (from section)"
                      : userChangedStructure
                        ? " (manually selected)"
                        : ""}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {!selectedSectionId || !selectedAcademicYearId ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <CalendarClock className="h-12 w-12 text-muted-foreground/50 mb-4" />
              <h3 className="text-lg font-medium text-muted-foreground">Select a section and academic year</h3>
              <p className="text-sm text-muted-foreground/70 mt-1">
                {!academicYearsLoading && academicYears.length === 0
                  ? "Create an academic year and activate it, then choose a section to view the timetable."
                  : "Choose a section and academic year above to view the timetable."}
              </p>
            </CardContent>
          </Card>
        ) : gridLoading ? (
          <Card>
            <CardContent className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </CardContent>
          </Card>
        ) : (
          <TimetableWeekGrid
            periods={periods}
            entries={entries}
            mode="editable"
            emptyPeriodsMessage={
              !effectiveStructureId
                ? "No timetable structure selected. Select a structure above or assign one to the section."
                : "No periods found for this structure. Create periods in the timetable structure first."
            }
            onEditEntry={handleEditEntry}
            onDeleteEntry={handleDeleteEntry}
            onCreateCell={(periodId, dayOfWeek) => {
              setEditingEntry(null)
              setSelectedPeriodId(periodId)
              setSelectedDayOfWeek(dayOfWeek)
              setCreateDialogOpen(true)
            }}
            onCopyFromMonday={handleCopyFromMonday}
            copyingDayOfWeek={copyingDayOfWeek}
          />
        )}
      </motion.div>

      <EditTimetableStructureDialog
        open={editStructureOpen}
        onOpenChange={setEditStructureOpen}
        structure={selectedStructure ?? null}
      />

      <CreateTimetableEntryDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        entry={editingEntry}
        defaultSectionId={selectedSectionId}
        defaultAcademicYearId={selectedAcademicYearId}
        defaultPeriodId={selectedPeriodId}
        defaultDayOfWeek={selectedDayOfWeek}
        periods={periods}
      />
    </>
  )
}
