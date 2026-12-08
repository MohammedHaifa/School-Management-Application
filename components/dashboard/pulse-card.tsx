"use client"

import { Minus, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export type PulseComparison = {
  value: number | null
  unit: "%" | "pp" | ""
  label: string
  description: string
  positiveIsGood?: boolean
}
export type PulseTone = "blue" | "emerald" | "cyan" | "violet" | "amber" | "rose"

const tones: Record<PulseTone, string> = {
  blue: "bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
  emerald: "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  cyan: "bg-cyan-500/10 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-400",
  violet: "bg-violet-500/10 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400",
  amber: "bg-amber-500/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
  rose: "bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
}

const glow: Record<PulseTone, string> = {
  blue: "bg-blue-500",
  emerald: "bg-emerald-500",
  cyan: "bg-cyan-500",
  violet: "bg-violet-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
}

function formatComparison(comparison: PulseComparison): string {
  const { value, unit } = comparison
  if (value == null) return "—"
  return `${value > 0 ? "+" : ""}${Number(value.toFixed(1))}${unit === "pp" ? " pp" : unit}`
}

export function ComparisonBadge({ comparison }: { comparison: PulseComparison }) {
  const value = comparison.value
  const good = value != null && (comparison.positiveIsGood === false ? value < 0 : value > 0)
  const neutral = value == null || value === 0
  const TrendIcon = value == null || value === 0 ? Minus : value > 0 ? TrendingUp : TrendingDown

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 text-xs font-semibold",
        neutral
          ? "text-muted-foreground"
          : good
            ? "text-emerald-600 dark:text-emerald-400"
            : "text-rose-600 dark:text-rose-400",
      )}
      title={comparison.description}
    >
      <TrendIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="tabular-nums">{formatComparison(comparison)}</span>
      <span className="min-w-0 truncate font-normal text-muted-foreground">{comparison.label}</span>
    </div>
  )
}

export function PulseCard({
  title,
  value,
  description,
  icon: Icon,
  tone = "blue",
  comparison,
  compact = false,
}: {
  title: string
  value: string | number
  description?: string
  icon: LucideIcon
  tone?: PulseTone
  comparison?: PulseComparison
  compact?: boolean
}) {
  return (
    <article
      className={cn(
        "insight-surface group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg",
        compact ? "p-3.5" : "p-5 sm:p-6",
      )}
    >
      {/* Soft accent glow — keeps each card's tone without fighting the layout */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute -right-10 -top-10 rounded-full opacity-[0.14] blur-2xl",
          compact ? "h-16 w-16" : "h-28 w-28",
          glow[tone],
        )}
      />

      <div className="relative flex items-start justify-between gap-3">
        <h2 className={cn("min-w-0 font-medium text-muted-foreground", compact ? "text-[13px]" : "text-sm")}>{title}</h2>
        <div className={cn("flex shrink-0 items-center justify-center rounded-xl", tones[tone], compact ? "h-8 w-8" : "h-9 w-9")}>
          <Icon className={compact ? "h-4 w-4" : "h-[18px] w-[18px]"} strokeWidth={1.9} aria-hidden="true" />
        </div>
      </div>

      <p className={cn("relative break-words font-bold leading-tight tracking-tight tabular-nums", compact ? "mt-2 text-xl" : "mt-3 text-3xl")}>
        {typeof value === "number" ? value.toLocaleString("en-IN") : value}
      </p>

      {description && (
        <p className={cn("relative mt-1.5 leading-relaxed text-muted-foreground", compact ? "text-[11px]" : "text-xs")}>{description}</p>
      )}

      {comparison && (
        <div className={cn("relative mt-auto", compact ? "pt-2.5" : "pt-4")}>
          <ComparisonBadge comparison={comparison} />
        </div>
      )}
    </article>
  )
}
