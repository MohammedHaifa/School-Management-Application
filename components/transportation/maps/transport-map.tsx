"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  APIProvider,
  AdvancedMarker,
  Map,
  Polyline,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps"
import { MapPin, Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { googleMapsBrowserKey } from "@/lib/transport/public-flags"
import { decodeEncodedPolyline, type LatLng } from "@/lib/transport/geo"

const INDIA_CENTER = { lat: 20.5937, lng: 78.9629 }
const MAP_ID = "DEMO_MAP_ID"

export type TransportMapMarkerKind = "start" | "stop" | "pickup" | "pickup-routed" | "area" | "bus"

export type TransportMapMarker = {
  id: string
  lat: number
  lng: number
  label?: string
  title?: string
  kind: TransportMapMarkerKind
  disabled?: boolean
  fit?: boolean
}

export type TransportMapPolyline = {
  id: string
  encoded?: string | null
  path?: LatLng[]
  color?: string
  opacity?: number
}

type TransportMapProps = {
  markers?: TransportMapMarker[]
  polylines?: TransportMapPolyline[]
  onMapClick?: (latLng: { lat: number; lng: number }) => void
  onMarkerClick?: (marker: TransportMapMarker) => void
  busPosition?: { lat: number; lng: number } | null
  fallbackPath?: LatLng[]
  className?: string
  fallbackHint?: string
  showSearch?: boolean
  onSearchSelect?: (place: { lat: number; lng: number; name?: string; address?: string }) => void
}

const PIN_COLORS: Record<TransportMapMarkerKind, { background: string; border: string; glyph: string }> = {
  start: { background: "#16a34a", border: "#14532d", glyph: "#ffffff" },
  stop: { background: "#2563eb", border: "#1e3a8a", glyph: "#ffffff" },
  pickup: { background: "#94a3b8", border: "#475569", glyph: "#ffffff" },
  "pickup-routed": { background: "#cbd5e1", border: "#94a3b8", glyph: "#475569" },
  area: { background: "#7c3aed", border: "#4c1d95", glyph: "#ffffff" },
  bus: { background: "#f59e0b", border: "#b45309", glyph: "#ffffff" },
}

function focusFromMarkers(markers: TransportMapMarker[]) {
  const lastStop = [...markers].reverse().find((m) => m.kind === "stop")
  const start = markers.find((m) => m.kind === "start")
  const pickup = markers.find((m) => m.kind === "pickup" || m.kind === "pickup-routed")
  const area = markers.find((m) => m.kind === "area")
  const chosen = lastStop || start || pickup || area
  if (!chosen) return { center: INDIA_CENTER, zoom: 5 }
  return { center: { lat: chosen.lat, lng: chosen.lng }, zoom: 14 }
}

function FitToMarkers({ markers }: { markers: TransportMapMarker[] }) {
  const map = useMap()
  const didFit = useRef(false)
  const focus = markers.filter((m) => m.fit)
  const fitKey = focus.map((m) => `${m.id}:${m.lat}:${m.lng}`).join("|")

  useEffect(() => {
    if (!map || focus.length === 0 || didFit.current) return
    didFit.current = true
    if (focus.length === 1) {
      map.setCenter({ lat: focus[0].lat, lng: focus[0].lng })
      map.setZoom(14)
      return
    }
    const bounds = new google.maps.LatLngBounds()
    for (const marker of focus) {
      bounds.extend({ lat: marker.lat, lng: marker.lng })
    }
    map.fitBounds(bounds, 56)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, fitKey])

  return null
}

type SearchHit = {
  id: string
  label: string
  sub?: string
  lat?: number
  lng?: number
  placeId?: string
  kind: "existing" | "google"
}

function MapSearch({
  markers,
  onPick,
}: {
  markers: TransportMapMarker[]
  onPick: (place: { lat: number; lng: number; name?: string; address?: string }) => void
}) {
  const map = useMap()
  const places = useMapsLibrary("places")
  const [query, setQuery] = useState("")
  const [hits, setHits] = useState<SearchHit[]>([])
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const needle = query.trim().toLowerCase()
    if (needle.length < 2) {
      setHits([])
      return
    }

    const existing: SearchHit[] = markers
      .filter((marker) => marker.id !== "selected" && marker.title?.toLowerCase().includes(needle))
      .slice(0, 6)
      .map((marker) => ({
        id: marker.id,
        label: marker.title || marker.label || "Pickup",
        sub: "Existing pickup",
        lat: marker.lat,
        lng: marker.lng,
        kind: "existing",
      }))

    let cancelled = false
    const timer = window.setTimeout(async () => {
      let googleHits: SearchHit[] = []
      try {
        if (places?.AutocompleteService) {
          const service = new places.AutocompleteService()
          const predictions = await new Promise<google.maps.places.AutocompletePrediction[]>((resolve) => {
            service.getPlacePredictions(
              { input: query.trim(), componentRestrictions: { country: "in" } },
              (items, status) => {
                if (status !== google.maps.places.PlacesServiceStatus.OK || !items) {
                  resolve([])
                  return
                }
                resolve(items)
              },
            )
          })
          googleHits = predictions.slice(0, 5).map((item) => ({
            id: item.place_id,
            label: item.structured_formatting?.main_text || item.description,
            sub: item.structured_formatting?.secondary_text || "Google place",
            placeId: item.place_id,
            kind: "google",
          }))
        } else if (google.maps?.Geocoder) {
          const geocoder = new google.maps.Geocoder()
          const result = await geocoder.geocode({ address: query.trim(), region: "IN" })
          googleHits = (result.results || []).slice(0, 5).map((item) => ({
            id: item.place_id,
            label: item.formatted_address,
            sub: "Google place",
            lat: item.geometry.location.lat(),
            lng: item.geometry.location.lng(),
            kind: "google",
          }))
        }
      } catch {
        googleHits = []
      }
      if (!cancelled) setHits([...existing, ...googleHits])
    }, 250)

    setHits(existing)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [markers, places, query])

  const choose = async (hit: SearchHit) => {
    let lat = hit.lat
    let lng = hit.lng
    if ((lat == null || lng == null) && hit.placeId && places) {
      const service = new places.PlacesService(map ?? document.createElement("div"))
      const details = await new Promise<google.maps.places.PlaceResult | null>((resolve) => {
        service.getDetails({ placeId: hit.placeId, fields: ["geometry", "name", "formatted_address"] }, (place) => {
          resolve(place)
        })
      })
      lat = details?.geometry?.location?.lat()
      lng = details?.geometry?.location?.lng()
      if (lat != null && lng != null) {
        map?.panTo({ lat, lng })
        map?.setZoom(16)
        onPick({
          lat,
          lng,
          name: details?.name || hit.label,
          address: details?.formatted_address || hit.sub,
        })
        setQuery(details?.name || hit.label)
        setOpen(false)
        return
      }
    }
    if (lat == null || lng == null) return
    map?.panTo({ lat, lng })
    map?.setZoom(16)
    onPick({ lat, lng, name: hit.label, address: hit.sub })
    setQuery(hit.label)
    setOpen(false)
  }

  return (
    <div className="pointer-events-auto absolute left-3 right-3 top-3 z-10 sm:left-3 sm:right-auto sm:w-[320px]">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search a place or existing pickup"
          className="h-9 w-full rounded-md border bg-background/95 pl-8 pr-3 text-sm shadow-sm outline-none focus:ring-2 focus:ring-ring"
        />
        {open && hits.length > 0 ? (
          <div className="absolute mt-1 max-h-64 w-full overflow-y-auto rounded-md border bg-background shadow-lg">
            {hits.map((hit) => (
              <button
                key={`${hit.kind}-${hit.id}`}
                type="button"
                className="flex w-full flex-col items-start gap-0.5 px-3 py-2 text-left text-sm hover:bg-accent"
                onClick={() => void choose(hit)}
              >
                <span className="font-medium">{hit.label}</span>
                {hit.sub ? <span className="text-xs text-muted-foreground">{hit.sub}</span> : null}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function MapFallback({
  markers,
  hint,
  className,
}: {
  markers: TransportMapMarker[]
  hint?: string
  className?: string
}) {
  const listed = markers.filter((m) => m.kind === "start" || m.kind === "stop" || m.kind === "area" || m.kind === "bus")
  return (
    <div
      className={cn(
        "flex min-h-[320px] flex-col rounded-lg border border-dashed bg-muted/30 p-4",
        className,
      )}
    >
      <div className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
        <MapPin className="h-4 w-4" />
        <span>{hint || "Map unavailable. Add a Google Maps browser key to show the path."}</span>
      </div>
      {listed.length > 0 ? (
        <ol className="space-y-1 text-sm">
          {listed.map((marker) => (
            <li key={marker.id} className="flex items-center gap-2">
              <span className="font-medium">{marker.title || marker.label || marker.kind}</span>
              <span className="font-mono text-xs text-muted-foreground">
                {marker.lat.toFixed(4)}, {marker.lng.toFixed(4)}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  )
}

export function TransportMap({
  markers = [],
  polylines = [],
  onMapClick,
  onMarkerClick,
  busPosition,
  fallbackPath = [],
  className,
  fallbackHint,
  showSearch = false,
  onSearchSelect,
}: TransportMapProps) {
  const apiKey = googleMapsBrowserKey()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setReady(true)
  }, [])

  const allMarkers = useMemo(() => {
    if (!busPosition) return markers
    const withoutBus = markers.filter((m) => m.kind !== "bus")
    return [
      ...withoutBus,
      {
        id: "bus-live",
        lat: busPosition.lat,
        lng: busPosition.lng,
        kind: "bus" as const,
        title: "Bus",
        label: "B",
        fit: false,
      },
    ]
  }, [markers, busPosition])

  const { center, zoom } = useMemo(() => focusFromMarkers(allMarkers), [allMarkers])

  if (!ready) {
    return <div className={cn("min-h-[320px] rounded-lg border bg-muted/20", className)} />
  }

  if (!apiKey) {
    return <MapFallback markers={allMarkers} hint={fallbackHint} className={className} />
  }

  return (
    <APIProvider apiKey={apiKey} region="IN" language="en" libraries={["marker", "geometry", "places"]}>
      <div className={cn("relative min-h-[320px] w-full overflow-hidden rounded-lg border", className)}>
      {showSearch ? (
        <MapSearch
          markers={allMarkers}
          onPick={(place) => {
            onSearchSelect?.(place)
            onMapClick?.({ lat: place.lat, lng: place.lng })
          }}
        />
      ) : null}
      <Map
        className="h-full min-h-[320px] w-full"
        defaultCenter={center}
        defaultZoom={zoom}
        mapId={MAP_ID}
        gestureHandling="greedy"
        onClick={(event) => {
          const latLng = event.detail.latLng
          if (!latLng || !onMapClick) return
          onMapClick({ lat: latLng.lat, lng: latLng.lng })
        }}
      >
        <FitToMarkers markers={allMarkers} />
        {polylines.map((line) => {
          const path =
            line.path && line.path.length >= 2
              ? line.path
              : line.encoded
                ? decodeEncodedPolyline(line.encoded)
                : []
          if (path.length < 2) return null
          return (
            <Polyline
              key={line.id}
              path={path}
              strokeColor={line.color || "#2563eb"}
              strokeOpacity={line.opacity ?? 0.95}
              strokeWeight={6}
              geodesic
            />
          )
        })}
        {fallbackPath.length >= 2 ? (
          <Polyline
            path={fallbackPath}
            strokeColor="#2563eb"
            strokeOpacity={0.45}
            strokeWeight={4}
            geodesic
          />
        ) : null}
        {allMarkers.map((marker) => {
          const colors = PIN_COLORS[marker.kind]
          const selected = marker.kind === "start" || marker.kind === "stop"
          return (
            <AdvancedMarker
              key={marker.id}
              position={{ lat: marker.lat, lng: marker.lng }}
              title={marker.title}
              zIndex={selected ? 200 : marker.kind === "bus" ? 300 : 50}
              onClick={() => {
                if (marker.disabled) return
                onMarkerClick?.(marker)
              }}
            >
              <div
                className="flex items-center justify-center rounded-full border-2 text-[11px] font-bold text-white shadow-md"
                style={{
                  background: colors.background,
                  borderColor: colors.border,
                  width: selected ? 28 : 22,
                  height: selected ? 28 : 22,
                }}
              >
                {marker.label || ""}
              </div>
            </AdvancedMarker>
          )
        })}
      </Map>
      </div>
    </APIProvider>
  )
}
