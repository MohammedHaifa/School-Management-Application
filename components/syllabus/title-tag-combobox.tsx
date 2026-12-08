"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useSyllabusTitleTags } from "@/hooks/use-syllabus"
import type { SyllabusTitleTag, SyllabusTitleTagKind } from "@/lib/api/syllabus"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"

interface TitleTagComboboxProps {
  kind: SyllabusTitleTagKind
  /** From the plan's section-subject — never asked in UI */
  subjectId: string | null | undefined
  value: string
  onChange: (value: string) => void
  onSubmit?: () => void
  placeholder?: string
  disabled?: boolean
  className?: string
  id?: string
}

export function TitleTagCombobox({
  kind,
  subjectId,
  value,
  onChange,
  onSubmit,
  placeholder,
  disabled,
  className,
  id,
}: TitleTagComboboxProps) {
  const [open, setOpen] = useState(false)
  const [debouncedQ, setDebouncedQ] = useState("")
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(value.trim()), 200)
    return () => clearTimeout(t)
  }, [value])

  const { data: tagsData } = useSyllabusTitleTags(
    kind,
    subjectId,
    debouncedQ || undefined
  )
  const tags: SyllabusTitleTag[] = tagsData ?? []

  const exactMatch = useMemo(() => {
    const n = value.trim().toLowerCase()
    if (!n) return false
    return tags.some((t: SyllabusTitleTag) => t.label.toLowerCase() === n)
  }, [tags, value])

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", onDoc)
    return () => document.removeEventListener("mousedown", onDoc)
  }, [])

  return (
    <div ref={rootRef} className={cn("relative min-w-0 flex-1", className)}>
      <Input
        id={id}
        value={value}
        disabled={disabled}
        placeholder={placeholder || `Enter ${kind} title…`}
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault()
            onSubmit?.()
            setOpen(false)
          }
          if (e.key === "Escape") setOpen(false)
        }}
      />
      {open && (
        <div className="absolute z-30 mt-1 w-full max-h-52 overflow-auto rounded-md border bg-popover text-popover-foreground shadow-md">
          {tags.length === 0 && !value.trim() && (
            <div className="px-3 py-2 text-xs text-muted-foreground">
              No saved tags yet — type free text; it becomes a tag when you add.
            </div>
          )}
          {tags.map((t: SyllabusTitleTag) => (
            <button
              key={t.id}
              type="button"
              className="flex w-full items-center justify-between px-3 py-2 text-sm hover:bg-accent text-left"
              onMouseDown={(e) => {
                e.preventDefault()
                onChange(t.label)
                setOpen(false)
              }}
            >
              <span>{t.label}</span>
              <span className="text-xs text-muted-foreground">used {t.useCount}×</span>
            </button>
          ))}
          {value.trim() && !exactMatch && (
            <button
              type="button"
              className="flex w-full items-center justify-between px-3 py-2 text-sm text-primary font-medium hover:bg-accent text-left border-t"
              onMouseDown={(e) => {
                e.preventDefault()
                onChange(value.trim())
                setOpen(false)
              }}
            >
              <span>Create “{value.trim()}”</span>
              <span className="text-xs">new tag</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
