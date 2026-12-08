"use client"

import { cn } from "@/lib/utils"
import type { ParentStudent } from "@/lib/api/parents"

type ZaiChildPickerProps = {
  children: ParentStudent[]
  selectedId: string | null
  onSelect: (id: string) => void
  compact?: boolean
}

function childLabel(child: ParentStudent) {
  const name = `${child.firstName || ""} ${child.lastName || ""}`.trim() || "Child"
  const klass = [child.gradeName, child.sectionName].filter(Boolean).join(" · ")
  return { name, klass }
}

export function ZaiChildPicker({
  children,
  selectedId,
  onSelect,
  compact = false,
}: ZaiChildPickerProps) {
  if (children.length < 2) return null

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", compact && "w-full")}>
      <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        Asking about
      </span>
      {children.map((child) => {
        const { name, klass } = childLabel(child)
        const active = selectedId === child.id
        return (
          <button
            key={child.id}
            type="button"
            onClick={() => onSelect(child.id)}
            className={cn(
              "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
              active
                ? "border-primary/30 bg-primary/10 text-primary"
                : "border-border/70 bg-background/70 text-muted-foreground hover:text-foreground",
            )}
          >
            {name}
            {klass ? <span className="ml-1 opacity-70">{klass}</span> : null}
          </button>
        )
      })}
    </div>
  )
}

export function parentChildName(
  children: ParentStudent[],
  selectedId: string | null,
): string | null {
  const child = children.find((c) => c.id === selectedId) || children[0]
  if (!child) return null
  return `${child.firstName || ""} ${child.lastName || ""}`.trim() || null
}
