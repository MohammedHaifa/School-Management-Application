/** Earth radius in km — matches `haversineDistance` in transportation.service.js. */
const EARTH_KM = 6371

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
) {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return EARTH_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function roundKm(km: number) {
  return Math.round(km * 1000) / 1000
}

/** Soft far-stop warn from the design doc. Does not block. */
export function farStopWarning({
  chosenKm,
  nearestKm,
}: {
  chosenKm: number
  nearestKm: number | null
}) {
  if (nearestKm == null) return null
  const extra = chosenKm - nearestKm
  if (chosenKm >= 2 * nearestKm || extra >= 1) {
    return { nearestKm, chosenKm, extraKm: extra }
  }
  return null
}

export function formatMeters(meters: number | null | undefined) {
  if (meters == null || !Number.isFinite(meters)) return "—"
  if (meters < 1000) return `${Math.round(meters)} m`
  return `${(meters / 1000).toFixed(1)} km`
}

export function formatDurationSeconds(seconds: number | null | undefined) {
  if (seconds == null || !Number.isFinite(seconds)) return "—"
  if (seconds < 60) return `${Math.round(seconds)}s`
  return `${Math.round(seconds / 60)} min`
}

export const FAR_WARN_STORAGE_PREFIX = "transport.routeBuilder.farWarn."

export function farWarnStorageKey(routeId: string) {
  return `${FAR_WARN_STORAGE_PREFIX}${routeId}`
}

export type LatLng = { lat: number; lng: number }

/** Google encoded polyline (1e5 precision). */
export function decodeEncodedPolyline(encoded: string): LatLng[] {
  if (!encoded) return []
  const points: LatLng[] = []
  let index = 0
  let lat = 0
  let lng = 0
  while (index < encoded.length) {
    let result = 0
    let shift = 0
    let byte: number
    do {
      byte = encoded.charCodeAt(index++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20)
    lat += result & 1 ? ~(result >> 1) : result >> 1
    result = 0
    shift = 0
    do {
      byte = encoded.charCodeAt(index++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20)
    lng += result & 1 ? ~(result >> 1) : result >> 1
    points.push({ lat: lat / 1e5, lng: lng / 1e5 })
  }
  return points
}
