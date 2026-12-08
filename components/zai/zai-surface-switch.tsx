"use client"

import { BookOpen, Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"
import { ZAI_ACADEMICS_ENABLED } from "@/lib/zai/surfaces"
import {
  useZaiSurfaceStore,
  type ZaiSurface,
} from "@/stores/zai-surface-store"

type ZaiSurfaceSwitchProps = {
  compact?: boolean
  disabled?: boolean
  onChange?: (next: ZaiSurface, prev: ZaiSurface) => void
}

/**
 * Surface ids stay `learn` (school-data MCP) and `academics` (NCERT MCP).
 * Button copy is purpose-first: school records vs actual study.
 */
const OPTIONS: {
  id: ZaiSurface
  label: string
  short: string
  icon: typeof Sparkles
}[] = [
  { id: "learn", label: "School", short: "School", icon: Sparkles },
  { id: "academics", label: "Learn With Zai", short: "Learn With Zai", icon: BookOpen },
]

export function ZaiSurfaceSwitch({
  compact = false,
  disabled = false,
  onChange,
}: ZaiSurfaceSwitchProps) {
  const surface = useZaiSurfaceStore((s) => s.surface)
  const setSurface = useZaiSurfaceStore((s) => s.setSurface)

  if (!ZAI_ACADEMICS_ENABLED) return null

  return (
    <div
      role="tablist"
      aria-label="What to ask ZAI"
      className={cn(
        "inline-flex items-center rounded-full border border-border/70 bg-muted/40 p-0.5",
        compact && "max-w-full",
      )}
    >
      {OPTIONS.map((opt) => {
        const active = surface === opt.id
        const Icon = opt.icon
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={disabled}
            onClick={() => {
              if (opt.id === surface) return
              const prev = surface
              setSurface(opt.id)
              onChange?.(opt.id, prev)
            }}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
              compact ? "min-w-0 px-2" : "sm:px-3",
              active && opt.id === "learn" &&
                "bg-background text-primary shadow-sm ring-1 ring-primary/15",
              active && opt.id === "academics" &&
                "bg-teal-600 text-white shadow-sm",
              !active && "text-muted-foreground hover:text-foreground",
              disabled && "cursor-not-allowed opacity-60",
            )}
          >
            <Icon className="h-3 w-3 shrink-0" />
            <span className={cn(compact && "sm:inline")}>
              {compact ? opt.short : opt.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function zaiSurfaceStatus(surface: ZaiSurface): string {
  return surface === "academics"
    ? "Published textbooks"
    : "School data · read-only"
}

export function zaiSurfacePlaceholder(surface: ZaiSurface, compact: boolean): string {
  if (surface === "academics") {
    return compact
      ? "Ask about a chapter or topic…"
      : "Ask about a topic, explanation, or practice questions…"
  }
  return compact ? "Message ZAI…" : "Ask ZAI anything about your school data..."
}
