"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Loader2, Search, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { useDebounce } from "@/hooks/use-debounce"
import { useEnrollments } from "@/hooks/use-enrollments"
import type { Enrollment } from "@/lib/api/enrollments"
import { unwrapList } from "@/lib/api/hostel"
import { cn } from "@/lib/utils"

const MIN_QUERY = 2
const DEBOUNCE_MS = 300

export function studentDisplayName(enrollment: Enrollment) {
  return [enrollment.student?.firstName, enrollment.student?.lastName].filter(Boolean).join(" ").trim() || "Student"
}

function highlight(text: string, query: string) {
  if (!query) return text
  const index = text.toLowerCase().indexOf(query.toLowerCase())
  if (index < 0) return text
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded-sm bg-amber-200 px-0.5 text-inherit dark:bg-amber-900/70">{text.slice(index, index + query.length)}</mark>
      {text.slice(index + query.length)}
    </>
  )
}

export function StudentSearch({
  value,
  onSelect,
  extraFilters,
  label = "Search student",
  placeholder = "Search by name or admission number",
  required = false,
  disabled = false,
  hint,
  variant = "default",
  scope = "assigned",
  persistSelection = true,
}: {
  value?: string
  onSelect: (enrollment: Enrollment | null) => void
  extraFilters?: Record<string, string>
  label?: string
  placeholder?: string
  required?: boolean
  disabled?: boolean
  hint?: string
  variant?: "default" | "hero"
  scope?: "assigned" | "school"
  persistSelection?: boolean
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [selected, setSelected] = useState<Enrollment | null>(null)
  const debouncedQuery = useDebounce(query.trim(), DEBOUNCE_MS)
  const canSearch = !disabled && debouncedQuery.length >= MIN_QUERY
  const needsSelected = Boolean(value) && selected?.id !== value

  const searchQuery = useEnrollments(
    canSearch ? { search: debouncedQuery, status: "active", ...extraFilters } : undefined,
    { enabled: canSearch },
  )
  const selectedQuery = useEnrollments(
    needsSelected && value ? { id: value, status: "active", ...extraFilters } : undefined,
    { enabled: needsSelected && Boolean(value) },
  )

  const matches = useMemo(() => unwrapList<Enrollment>(searchQuery.data), [searchQuery.data])
  const resolvedSelected = useMemo(
    () => unwrapList<Enrollment>(selectedQuery.data)[0] || null,
    [selectedQuery.data],
  )

  useEffect(() => {
    if (resolvedSelected && resolvedSelected.id === value) setSelected(resolvedSelected)
  }, [resolvedSelected, value])

  useEffect(() => {
    if (!value) setSelected(null)
  }, [value])

  useEffect(() => {
    setActiveIndex(0)
  }, [debouncedQuery])

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", onPointerDown)
    return () => document.removeEventListener("mousedown", onPointerDown)
  }, [])

  const isHero = variant === "hero"
  const isSchoolScope = scope === "school"
  const showSelected = persistSelection && selected && selected.id === value

  const choose = (enrollment: Enrollment) => {
    if (persistSelection) setSelected(enrollment)
    setQuery("")
    setOpen(false)
    onSelect(enrollment)
  }

  const clear = () => {
    setSelected(null)
    setQuery("")
    setOpen(false)
    onSelect(null)
  }

  const showDropdown = open && !showSelected && query.trim().length >= MIN_QUERY
  const waiting = query.trim().length >= MIN_QUERY && query.trim() !== debouncedQuery

  return (
    <div ref={rootRef} className="space-y-2">
      {label ? (
        <Label>
          {label}
          {required ? <span className="text-destructive"> *</span> : null}
        </Label>
      ) : null}

      {showSelected ? (
        <div className="flex items-center gap-3 rounded-md border border-primary/30 bg-primary/5 px-3 py-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
            {studentDisplayName(selected).slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{studentDisplayName(selected)}</p>
            <p className="truncate text-xs text-muted-foreground">
              {[selected.student?.admissionNumber, selected.grade?.gradeName, selected.section?.sectionName]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <button type="button" className="rounded-sm p-1 text-muted-foreground hover:text-foreground" onClick={clear} aria-label="Clear student">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="relative z-30">
          <Search className={cn(
            "pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground",
            isHero ? "h-5 w-5 text-primary" : "h-4 w-4",
          )} />
          <Input
            value={query}
            disabled={disabled}
            placeholder={placeholder}
            className={cn("ps-9", isHero && "h-12 rounded-xl border-primary/25 bg-background text-base shadow-sm")}
            role="combobox"
            aria-expanded={showDropdown}
            aria-autocomplete="list"
            autoComplete="off"
            onFocus={() => setOpen(true)}
            onChange={(event) => {
              setQuery(event.target.value)
              setOpen(true)
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setOpen(false)
                return
              }
              if (event.key === "ArrowDown") {
                event.preventDefault()
                setActiveIndex((index) => Math.min(index + 1, Math.max(matches.length - 1, 0)))
              }
              if (event.key === "ArrowUp") {
                event.preventDefault()
                setActiveIndex((index) => Math.max(index - 1, 0))
              }
              if (event.key === "Enter" && matches[activeIndex]) {
                event.preventDefault()
                choose(matches[activeIndex])
              }
            }}
          />
          {searchQuery.isFetching || waiting ? (
            <Loader2 className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
          ) : null}

          {showDropdown ? (
            <div className={cn(
              "absolute left-0 right-0 z-[80] w-full overflow-hidden border bg-popover shadow-lg",
              isHero ? "mt-2 rounded-xl" : "mt-1 rounded-md",
            )}>
              <div className="flex items-center justify-between border-b bg-muted/40 px-3 py-1.5 text-[11px] font-medium text-muted-foreground">
                <span>
                  {searchQuery.isFetching || waiting
                    ? "Searching…"
                    : `${matches.length} match${matches.length === 1 ? "" : "es"}${isSchoolScope ? "" : " in your classes"}`}
                </span>
                <Badge variant="secondary" className="border-transparent bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                  {isSchoolScope ? "Active" : "Assigned only"}
                </Badge>
              </div>
              {matches.length === 0 && !searchQuery.isFetching && !waiting ? (
                <p className="px-3 py-4 text-center text-sm text-muted-foreground">
                  {isSchoolScope
                    ? `No student matches “${debouncedQuery}”.`
                    : `No assigned student matches “${debouncedQuery}”.`}
                </p>
              ) : (
                <ul role="listbox" className="max-h-64 overflow-y-auto">
                  {matches.map((enrollment, index) => {
                    const name = studentDisplayName(enrollment)
                    const admission = enrollment.student?.admissionNumber || ""
                    return (
                      <li key={enrollment.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={index === activeIndex}
                          className={cn(
                            "flex w-full items-center gap-3 px-3 py-2 text-left",
                            index === activeIndex ? "bg-accent" : "hover:bg-muted/60",
                          )}
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={() => choose(enrollment)}
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                            {name.slice(0, 2).toUpperCase()}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{highlight(name, debouncedQuery)}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {[enrollment.grade?.gradeName, enrollment.section?.sectionName, enrollment.hostelOptedIn ? "Hosteler" : "Day scholar", enrollment.rollNumber ? `Roll ${enrollment.rollNumber}` : null]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </span>
                          {admission ? (
                            <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                              {highlight(admission, debouncedQuery)}
                            </span>
                          ) : null}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          ) : query.trim().length > 0 && query.trim().length < MIN_QUERY ? (
            <p className="mt-1 text-xs text-muted-foreground">Type at least {MIN_QUERY} characters.</p>
          ) : null}
        </div>
      )}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  )
}
