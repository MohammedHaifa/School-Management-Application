"use client"

import { useCallback, useEffect, useLayoutEffect, useState } from "react"
import { Controller, useFormContext } from "react-hook-form"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { useCourses } from "@/hooks/use-courses"
import { useGrades } from "@/hooks/use-grades"
import { useSections } from "@/hooks/use-sections"
import { useSubjects } from "@/hooks/use-subjects"
import {
  getHierarchyFilters,
  hasHierarchyFilters,
  useHierarchyFilterStore,
} from "@/stores/hierarchy-filter-store"
import { Loader2 } from "lucide-react"

export type FilterType = "courses" | "grades" | "sections" | "subjects"

const ALL_VALUE = "all"

interface HierarchySelection {
  courseId?: string
  gradeId?: string
  sectionId?: string
  subjectIds?: string[]
}

interface HierarchicalFilterProps {
  filters: FilterType[]
  names?: {
    courseId?: string
    gradeId?: string
    sectionId?: string
    subjectIds?: string
  }
  required?: {
    courseId?: boolean
    gradeId?: boolean
    sectionId?: boolean
    subjectIds?: boolean
  }
  onChange?: (values: HierarchySelection) => void
  values?: HierarchySelection
  labels?: {
    courseId?: string
    gradeId?: string
    sectionId?: string
    subjectIds?: string
  }
  disabled?: boolean
  compact?: boolean
  /**
   * When true (default), auto-picks the first course → grade → section as each
   * level loads (and again after a parent change clears the child).
   * Set false for forms that should start blank until the user chooses.
   */
  autoSelectFirst?: boolean
  /**
   * Remember Course/Grade/Section across page navigations (sessionStorage).
   * Defaults to true for list filters, false inside react-hook-form forms.
   */
  persistFilters?: boolean
  /**
   * Add an "All" choice for course, grade, and section so list pages can
   * keep the full set instead of requiring one child value.
   */
  allowAll?: boolean
  /**
   * Section-only empty choice, such as "Whole grade". Course and grade stay required.
   * Leave autoSelectFirst false so this choice is not replaced by the first section.
   */
  sectionAllLabel?: string
}

export function HierarchicalFilter({
  filters,
  names = {
    courseId: "courseId",
    gradeId: "gradeId",
    sectionId: "sectionId",
    subjectIds: "subjectIds",
  },
  required = {},
  onChange,
  values: controlledValues,
  labels = {
    courseId: "Course",
    gradeId: "Grade",
    sectionId: "Section",
    subjectIds: "Subjects",
  },
  disabled = false,
  compact = false,
  autoSelectFirst = true,
  persistFilters,
  allowAll = false,
  sectionAllLabel,
}: HierarchicalFilterProps) {
  const formContext = useFormContext()
  const isFormControlled = !!formContext
  const shouldPersist = persistFilters ?? !isFormControlled
  const setStoredFilters = useHierarchyFilterStore((s) => s.setFilters)

  const [localValues, setLocalValues] = useState<HierarchySelection>(() => {
    if (hasHierarchyFilters(controlledValues)) return controlledValues || {}
    if (shouldPersist && !isFormControlled) {
      return getHierarchyFilters()
    }
    return controlledValues || {}
  })

  /** Wait until session restore finishes before auto-selecting first options */
  const [readyForAutoSelect, setReadyForAutoSelect] = useState(!shouldPersist)

  const currentValues: HierarchySelection = isFormControlled
    ? {
        courseId: formContext.watch(names.courseId!),
        gradeId: formContext.watch(names.gradeId!),
        sectionId: formContext.watch(names.sectionId!),
        subjectIds: formContext.watch(names.subjectIds!),
      }
    : controlledValues !== undefined
      ? // Prefer parent state when set; fall back to local while hydrating from session
        hasHierarchyFilters(controlledValues)
        ? controlledValues
        : hasHierarchyFilters(localValues)
          ? localValues
          : controlledValues
      : localValues

  const { data: coursesData, isLoading: coursesLoading, isFetching: coursesFetching } = useCourses()
  const {
    data: gradesData,
    isLoading: gradesLoading,
    isFetching: gradesFetching,
  } = useGrades(filters.includes("courses") ? currentValues.courseId : undefined)
  const {
    data: sectionsData,
    isLoading: sectionsLoading,
    isFetching: sectionsFetching,
  } = useSections(
    filters.includes("grades") || filters.includes("sections")
      ? currentValues.gradeId
      : undefined,
    filters.includes("courses") ? currentValues.courseId : undefined,
  )
  const {
    data: subjectsData,
    isLoading: subjectsLoading,
    isFetching: subjectsFetching,
  } = useSubjects(
    filters.includes("subjects") && filters.includes("courses") ? currentValues.courseId : undefined,
  )

  const byName = (a: { name?: string; gradeName?: string; sectionName?: string }, b: { name?: string; gradeName?: string; sectionName?: string }) =>
    String(a.name || a.gradeName || a.sectionName || "").localeCompare(
      String(b.name || b.gradeName || b.sectionName || ""),
      undefined,
      { numeric: true, sensitivity: "base" },
    )

  const listRows = (payload: unknown): any[] => {
    if (!payload || typeof payload !== "object") return []
    const data = payload as { data?: { rows?: unknown[] }; rows?: unknown[] }
    if (Array.isArray(data.data?.rows)) return data.data.rows
    if (Array.isArray(data.rows)) return data.rows
    return []
  }

  const courses = listRows(coursesData).sort(byName)
  const allGrades = listRows(gradesData).sort(byName)
  const allSections = listRows(sectionsData).sort(byName)
  const subjects = subjectsData || []

  const filteredGrades = allGrades
  const filteredSections = allSections

  const hasCourse = Boolean(currentValues.courseId)
  const hasGrade = Boolean(currentValues.gradeId)
  const needsCourseFirst = !allowAll && filters.includes("courses") && !hasCourse
  const needsGradeFirst = !allowAll && filters.includes("grades") && !hasGrade
  const courseSelectValue = currentValues.courseId || (allowAll ? ALL_VALUE : "")
  const gradeSelectValue = currentValues.gradeId || (allowAll ? ALL_VALUE : "")
  const sectionEmptyLabel = sectionAllLabel || (allowAll ? "All sections" : "")
  const sectionHasEmpty = Boolean(sectionEmptyLabel)
  const sectionSelectValue = currentValues.sectionId || (sectionHasEmpty ? ALL_VALUE : "")

  /**
   * Child levels should show "Loading..." while their parent cascade is still resolving.
   * Use isFetching only when the field is empty so a background refetch does not flash
   * over an already-selected value.
   */
  const coursesBusy = coursesLoading || (!hasCourse && coursesFetching)
  const gradesBusy =
    !needsCourseFirst && !hasGrade && (gradesLoading || gradesFetching)
  // While grades load after a course change, section is also "pending" the cascade
  const sectionsBusy = allowAll
    ? !currentValues.sectionId && (sectionsLoading || sectionsFetching)
    : (hasCourse && !hasGrade && (gradesLoading || gradesFetching)) ||
      (!needsGradeFirst && !currentValues.sectionId && (sectionsLoading || sectionsFetching))
  const subjectsBusy =
    filters.includes("subjects") &&
    hasCourse &&
    (subjectsLoading || subjectsFetching)

  const gradePlaceholder = gradesBusy
    ? "Loading..."
    : needsCourseFirst
      ? "Select course first"
      : allowAll
        ? "All grades"
        : "Select grade"

  const sectionPlaceholder = sectionsBusy
    ? "Loading..."
    : needsGradeFirst
      ? "Select grade first"
      : allowAll
        ? "All sections"
        : "Select section"

  const handleChange = useCallback(
    (field: string, value: string | string[]) => {
      const nextValue = Array.isArray(value) ? value : value === ALL_VALUE ? undefined : value
      const newValues: HierarchySelection = {
        courseId: currentValues.courseId,
        gradeId: currentValues.gradeId,
        sectionId: currentValues.sectionId,
        subjectIds: currentValues.subjectIds,
        [field]: nextValue,
      }

      if (field === "courseId") {
        newValues.gradeId = undefined
        newValues.sectionId = undefined
        newValues.subjectIds = []
      } else if (field === "gradeId") {
        newValues.sectionId = undefined
      }

      if (isFormControlled && formContext) {
        formContext.setValue(field, nextValue, { shouldDirty: false, shouldValidate: true })
        if (field === "courseId") {
          formContext.setValue(names.gradeId!, undefined, { shouldDirty: false })
          formContext.setValue(names.sectionId!, undefined, { shouldDirty: false })
          formContext.setValue(names.subjectIds!, [], { shouldDirty: false })
        } else if (field === "gradeId") {
          formContext.setValue(names.sectionId!, undefined, { shouldDirty: false })
        }
      } else {
        setLocalValues(newValues)
      }

      if (shouldPersist) {
        setStoredFilters({
          courseId: newValues.courseId,
          gradeId: newValues.gradeId,
          sectionId: newValues.sectionId,
        })
      }

      onChange?.(newValues)
    },
    [
      currentValues.courseId,
      currentValues.gradeId,
      currentValues.sectionId,
      currentValues.subjectIds,
      formContext,
      isFormControlled,
      names.gradeId,
      names.sectionId,
      names.subjectIds,
      onChange,
      setStoredFilters,
      shouldPersist,
    ],
  )

  const handleSubjectToggle = (subjectId: string, checked: boolean) => {
    const current = currentValues.subjectIds || []
    const newSubjectIds = checked ? [...current, subjectId] : current.filter((id) => id !== subjectId)
    handleChange(names.subjectIds!, newSubjectIds)
  }

  // Restore shared filters before paint so auto-select does not overwrite them
  useLayoutEffect(() => {
    if (!shouldPersist || isFormControlled) {
      setReadyForAutoSelect(true)
      return
    }

    const stored = getHierarchyFilters()
    if (hasHierarchyFilters(stored)) {
      const parentEmpty = !hasHierarchyFilters(controlledValues)
      if (parentEmpty) {
        setLocalValues((prev) => ({
          ...prev,
          courseId: stored.courseId,
          gradeId: stored.gradeId,
          sectionId: stored.sectionId,
        }))
        onChange?.({
          courseId: stored.courseId,
          gradeId: stored.gradeId,
          sectionId: stored.sectionId,
        })
      }
    }

    setReadyForAutoSelect(true)
    // Intentionally once on mount — session restore only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (isFormControlled || controlledValues === undefined) return
    if (hasHierarchyFilters(controlledValues)) {
      setLocalValues(controlledValues)
    } else {
      // Parent cleared filters (Reset) — drop local so auto-select can re-seed
      setLocalValues((prev) => ({
        subjectIds: prev.subjectIds,
        courseId: undefined,
        gradeId: undefined,
        sectionId: undefined,
      }))
    }
  }, [controlledValues, isFormControlled])

  // ── Auto-select first option at each level ────────────────────────────────
  // Cascade: course loads → pick first → grades load → pick first → sections…
  // Skipped until session restore finishes so remembered filters win.
  useEffect(() => {
    if (!readyForAutoSelect || !autoSelectFirst || disabled) return
    if (!filters.includes("courses")) return
    if (coursesBusy || courses.length === 0) return

    const valid =
      currentValues.courseId && courses.some((c) => c.id === currentValues.courseId)
    if (valid) return

    handleChange("courseId", courses[0].id)
  }, [
    readyForAutoSelect,
    autoSelectFirst,
    disabled,
    filters,
    coursesBusy,
    courses,
    currentValues.courseId,
    handleChange,
  ])

  useEffect(() => {
    if (!readyForAutoSelect || !autoSelectFirst || disabled) return
    if (!filters.includes("grades")) return
    if (needsCourseFirst || gradesBusy || filteredGrades.length === 0) return

    const valid =
      currentValues.gradeId && filteredGrades.some((g) => g.id === currentValues.gradeId)
    if (valid) return

    handleChange("gradeId", filteredGrades[0].id)
  }, [
    readyForAutoSelect,
    autoSelectFirst,
    disabled,
    filters,
    needsCourseFirst,
    gradesBusy,
    filteredGrades,
    currentValues.gradeId,
    handleChange,
  ])

  useEffect(() => {
    if (!readyForAutoSelect || !autoSelectFirst || disabled) return
    if (!filters.includes("sections")) return
    if (needsGradeFirst || sectionsBusy || filteredSections.length === 0) return

    const valid =
      currentValues.sectionId &&
      filteredSections.some((s) => s.id === currentValues.sectionId)
    if (valid) return

    handleChange("sectionId", filteredSections[0].id)
  }, [
    readyForAutoSelect,
    autoSelectFirst,
    disabled,
    filters,
    needsGradeFirst,
    sectionsBusy,
    filteredSections,
    currentValues.sectionId,
    handleChange,
  ])

  const containerClass = compact
    ? "grid grid-cols-1 md:grid-cols-3 gap-4 min-w-0"
    : "space-y-4 min-w-0"

  return (
    <div className={containerClass}>
      {/* Courses Dropdown */}
      {filters.includes("courses") && (
        <div className="min-w-0 space-y-2">
          <Label htmlFor={names.courseId}>
            {labels.courseId}
            {required.courseId && <span className="text-destructive ml-1">*</span>}
          </Label>
          {isFormControlled ? (
            <Controller
              name={names.courseId!}
              control={formContext.control}
              rules={{ required: required.courseId }}
              render={({ field }) => (
                <Select
                  value={field.value || (allowAll ? ALL_VALUE : "")}
                  onValueChange={(value) => {
                    field.onChange(value === ALL_VALUE ? undefined : value)
                    handleChange(names.courseId!, value)
                  }}
                  disabled={disabled || coursesBusy}
                >
                  <SelectTrigger className="w-full min-w-0">
                    <SelectValue placeholder={coursesBusy ? "Loading..." : allowAll ? "All courses" : "Select course"} />
                  </SelectTrigger>
                  <SelectContent>
                    {coursesBusy && courses.length === 0 ? (
                      <div className="flex items-center justify-center gap-2 p-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading courses...
                      </div>
                    ) : courses.length === 0 ? (
                      <div className="p-2 text-sm text-muted-foreground">No courses available</div>
                    ) : (
                      <>
                        {allowAll && <SelectItem value={ALL_VALUE}>All courses</SelectItem>}
                        {courses.map((course) => (
                          <SelectItem key={course.id} value={course.id}>
                            {course.courseName}
                          </SelectItem>
                        ))}
                      </>
                    )}
                  </SelectContent>
                </Select>
              )}
            />
          ) : (
            <Select
              value={courseSelectValue}
              onValueChange={(value) => handleChange("courseId", value)}
              disabled={disabled || coursesBusy}
            >
              <SelectTrigger className="w-full min-w-0">
                <SelectValue placeholder={coursesBusy ? "Loading..." : allowAll ? "All courses" : "Select course"} />
              </SelectTrigger>
              <SelectContent>
                {coursesBusy && courses.length === 0 ? (
                  <div className="flex items-center justify-center gap-2 p-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading courses...
                  </div>
                ) : courses.length === 0 ? (
                  <div className="p-2 text-sm text-muted-foreground">No courses available</div>
                ) : (
                  <>
                    {allowAll && <SelectItem value={ALL_VALUE}>All courses</SelectItem>}
                    {courses.map((course) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.courseName}
                      </SelectItem>
                    ))}
                  </>
                )}
              </SelectContent>
            </Select>
          )}
        </div>
      )}

      {/* Grades Dropdown */}
      {filters.includes("grades") && (
        <div className="min-w-0 space-y-2">
          <Label htmlFor={names.gradeId}>
            {labels.gradeId}
            {required.gradeId && <span className="text-destructive ml-1">*</span>}
          </Label>
          {isFormControlled ? (
            <Controller
              name={names.gradeId!}
              control={formContext.control}
              rules={{ required: required.gradeId }}
              render={({ field }) => (
                <Select
                  value={field.value || (allowAll ? ALL_VALUE : "")}
                  onValueChange={(value) => {
                    field.onChange(value === ALL_VALUE ? undefined : value)
                    handleChange(names.gradeId!, value)
                  }}
                  disabled={disabled || gradesBusy || needsCourseFirst}
                >
                  <SelectTrigger className="w-full min-w-0">
                    <SelectValue placeholder={gradePlaceholder} />
                  </SelectTrigger>
                  <SelectContent>
                    {gradesBusy ? (
                      <div className="flex items-center justify-center gap-2 p-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading grades...
                      </div>
                    ) : filteredGrades.length === 0 && !allowAll ? (
                      <div className="p-2 text-sm text-muted-foreground">
                        {needsCourseFirst ? "Select a course first" : "No grades available"}
                      </div>
                    ) : (
                      <>
                        {allowAll && <SelectItem value={ALL_VALUE}>All grades</SelectItem>}
                        {filteredGrades.map((grade) => (
                          <SelectItem key={grade.id} value={grade.id}>
                            {grade.gradeName}
                          </SelectItem>
                        ))}
                      </>
                    )}
                  </SelectContent>
                </Select>
              )}
            />
          ) : (
            <Select
              value={gradeSelectValue}
              onValueChange={(value) => handleChange("gradeId", value)}
              disabled={disabled || gradesBusy || needsCourseFirst}
            >
              <SelectTrigger className="w-full min-w-0">
                <SelectValue placeholder={gradePlaceholder} />
              </SelectTrigger>
              <SelectContent>
                {gradesBusy ? (
                  <div className="flex items-center justify-center gap-2 p-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading grades...
                  </div>
                ) : filteredGrades.length === 0 && !allowAll ? (
                  <div className="p-2 text-sm text-muted-foreground">
                    {needsCourseFirst ? "Select a course first" : "No grades available"}
                  </div>
                ) : (
                  <>
                    {allowAll && <SelectItem value={ALL_VALUE}>All grades</SelectItem>}
                    {filteredGrades.map((grade) => (
                      <SelectItem key={grade.id} value={grade.id}>
                        {grade.gradeName}
                      </SelectItem>
                    ))}
                  </>
                )}
              </SelectContent>
            </Select>
          )}
        </div>
      )}

      {/* Sections Dropdown */}
      {filters.includes("sections") && (
        <div className="min-w-0 space-y-2">
          <Label htmlFor={names.sectionId}>
            {labels.sectionId}
            {required.sectionId && <span className="text-destructive ml-1">*</span>}
          </Label>
          {isFormControlled ? (
            <Controller
              name={names.sectionId!}
              control={formContext.control}
              rules={{ required: required.sectionId }}
              render={({ field }) => (
                <Select
                  value={field.value || (sectionHasEmpty ? ALL_VALUE : "")}
                  onValueChange={(value) => {
                    field.onChange(value === ALL_VALUE ? undefined : value)
                    handleChange(names.sectionId!, value)
                  }}
                  disabled={disabled || sectionsBusy || needsGradeFirst}
                >
                  <SelectTrigger className="w-full min-w-0">
                    <SelectValue placeholder={sectionPlaceholder} />
                  </SelectTrigger>
                  <SelectContent>
                    {sectionHasEmpty ? <SelectItem value={ALL_VALUE}>{sectionEmptyLabel}</SelectItem> : null}
                    {sectionsBusy ? (
                      <div className="flex items-center justify-center gap-2 p-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading sections...
                      </div>
                    ) : filteredSections.length === 0 && !sectionHasEmpty ? (
                      <div className="p-2 text-sm text-muted-foreground">
                        {needsGradeFirst ? "Select a grade first" : "No sections available"}
                      </div>
                    ) : (
                      filteredSections.map((section) => (
                        <SelectItem key={section.id} value={section.id}>
                          {section.sectionName}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              )}
            />
          ) : (
            <Select
              value={sectionSelectValue}
              onValueChange={(value) => handleChange("sectionId", value)}
              disabled={disabled || sectionsBusy || needsGradeFirst}
            >
              <SelectTrigger className="w-full min-w-0">
                <SelectValue placeholder={sectionPlaceholder} />
              </SelectTrigger>
              <SelectContent>
                {sectionHasEmpty ? <SelectItem value={ALL_VALUE}>{sectionEmptyLabel}</SelectItem> : null}
                {sectionsBusy ? (
                  <div className="flex items-center justify-center gap-2 p-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading sections...
                  </div>
                ) : filteredSections.length === 0 && !sectionHasEmpty ? (
                  <div className="p-2 text-sm text-muted-foreground">
                    {needsGradeFirst ? "Select a grade first" : "No sections available"}
                  </div>
                ) : (
                  filteredSections.map((section) => (
                    <SelectItem key={section.id} value={section.id}>
                      {section.sectionName}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          )}
        </div>
      )}

      {filters.includes("subjects") && (
        <div className="space-y-2">
          <Label>
            {labels.subjectIds}
            {required.subjectIds && <span className="text-destructive ml-1">*</span>}
          </Label>
          <div className="max-h-[200px] space-y-3 overflow-y-auto rounded-lg border p-4">
            {subjectsBusy ? (
              <div className="flex items-center justify-center gap-2 p-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading subjects...
              </div>
            ) : subjects.length === 0 ? (
              <p className="py-2 text-center text-sm text-muted-foreground">
                {needsCourseFirst ? "Select a course first" : "No subjects available"}
              </p>
            ) : (
              subjects.map((subject) => (
                <div key={subject.id} className="flex items-center space-x-3">
                  <Checkbox
                    id={subject.id}
                    checked={currentValues.subjectIds?.includes(subject.id)}
                    onCheckedChange={(checked) => handleSubjectToggle(subject.id, checked as boolean)}
                    disabled={disabled}
                  />
                  <label
                    htmlFor={subject.id}
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                  >
                    {subject.subjectName}
                  </label>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
