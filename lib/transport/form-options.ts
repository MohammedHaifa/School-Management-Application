/** Prisma VehicleCategoryType — values sent to the API. */
export const VEHICLE_CATEGORY_TYPES = [
  { value: "bus", label: "Bus" },
  { value: "van", label: "Van" },
  { value: "car", label: "Car" },
  { value: "auto", label: "Auto" },
] as const

/** Prisma EntityStatus — vehicles and driver assignments. */
export const ENTITY_STATUSES = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "suspended", label: "Suspended" },
] as const

export function parseRequiredCoordinate(
  raw: string,
  kind: "latitude" | "longitude",
): { value: number } | { error: string } {
  const label = kind === "latitude" ? "Latitude" : "Longitude"
  const trimmed = raw.trim()
  if (trimmed === "") return { error: `${label} is required` }
  const n = Number(trimmed)
  if (!Number.isFinite(n)) return { error: `${label} must be a number` }
  if (kind === "latitude" && (n < -90 || n > 90)) {
    return { error: "Latitude must be between -90 and 90" }
  }
  if (kind === "longitude" && (n < -180 || n > 180)) {
    return { error: "Longitude must be between -180 and 180" }
  }
  return { value: n }
}
