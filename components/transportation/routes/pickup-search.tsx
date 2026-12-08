"use client"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import type { PickupPoint } from "@/lib/api/transportation"

type PickupSearchProps = {
  points: PickupPoint[]
  query: string
  onQueryChange: (value: string) => void
  onSelect: (point: PickupPoint) => void
  excludeIds?: Set<string>
  distanceById?: Record<string, number>
  placeholder?: string
}

export function PickupSearch({
  points,
  query,
  onQueryChange,
  onSelect,
  excludeIds,
  distanceById,
  placeholder = "Search pickup points by name",
}: PickupSearchProps) {
  const needle = query.trim().toLowerCase()
  const rows = points.filter((point) => {
    if (excludeIds?.has(point.id)) return false
    if (!needle) return true
    return (
      point.name.toLowerCase().includes(needle) ||
      (point.address || "").toLowerCase().includes(needle)
    )
  })

  return (
    <div className="space-y-2">
      <Input
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        placeholder={placeholder}
      />
      <div className="max-h-48 overflow-y-auto rounded-md border">
        {rows.length === 0 ? (
          <p className="px-3 py-4 text-sm text-muted-foreground">No pickup points match.</p>
        ) : (
          rows.slice(0, 20).map((point) => {
            const routed = Boolean(point.route)
            const km = distanceById?.[point.id]
            return (
              <button
                key={point.id}
                type="button"
                disabled={routed}
                onClick={() => onSelect(point)}
                className={cn(
                  "flex w-full items-start justify-between gap-2 border-b px-3 py-2 text-left text-sm last:border-b-0",
                  routed
                    ? "cursor-not-allowed text-muted-foreground"
                    : "hover:bg-accent",
                )}
              >
                <span>
                  <span className="font-medium">{point.name}</span>
                  {routed ? (
                    <span className="mt-0.5 block text-xs">already on {point.route?.name}</span>
                  ) : point.address ? (
                    <span className="mt-0.5 block text-xs text-muted-foreground">{point.address}</span>
                  ) : null}
                </span>
                {km != null && !routed ? (
                  <span className="shrink-0 text-xs text-muted-foreground">{km.toFixed(1)} km</span>
                ) : null}
              </button>
            )
          })
        )}
      </div>
    </div>
  )
}
