/** Clock minutes from midnight, matching timetable periods (540 = 09:00). */

export function minutesToTimeInput(mins: number | null | undefined): string {
  if (mins == null || !Number.isInteger(mins) || mins < 0 || mins > 1439) return ""
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

export function timeInputToMinutes(value: string | null | undefined): number | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const match = /^(\d{1,2}):(\d{2})$/.exec(trimmed)
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null
  }
  return h * 60 + m
}

export function formatClockMinutes(mins: number | null | undefined): string | null {
  if (mins == null || !Number.isInteger(mins) || mins < 0 || mins > 1439) return null
  const h = Math.floor(mins / 60)
  const m = mins % 60
  const ampm = h >= 12 ? "PM" : "AM"
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`
}

export function clockMinutesFromIso(iso: string | Date | null | undefined): number | null {
  if (!iso) return null
  const d = iso instanceof Date ? iso : new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.getHours() * 60 + d.getMinutes()
}

/** How late the trip started vs the published departure. Never negative. */
export function tripDelayMinutes(
  startedAt: string | Date | null | undefined,
  scheduledDepartAt: number | null | undefined,
): number {
  const started = clockMinutesFromIso(startedAt)
  if (started == null || scheduledDepartAt == null) return 0
  return Math.max(0, started - scheduledDepartAt)
}

export function applyDelayMinutes(
  scheduled: number | null | undefined,
  delayMinutes: number,
): number | null {
  if (scheduled == null) return null
  return Math.min(1439, scheduled + Math.max(0, delayMinutes || 0))
}

export function suggestPickupTimes(args: {
  departAt: number | null
  stops: Array<{ id: string; durationSeconds: number | null }>
}): Record<string, number> {
  if (args.departAt == null) return {}
  let cursor = args.departAt
  const next: Record<string, number> = {}
  for (const stop of args.stops) {
    const hopMin = stop.durationSeconds != null ? Math.max(1, Math.round(stop.durationSeconds / 60)) : 5
    cursor = Math.min(1439, cursor + hopMin)
    next[stop.id] = cursor
  }
  return next
}
