"use client"

import { useMemo, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { TransportMap, type TransportMapMarker, type TransportMapPolyline } from "@/components/transportation/maps/transport-map"
import { PickupSearch } from "@/components/transportation/routes/pickup-search"
import { FarStopDialog, type FarStopPrompt } from "@/components/transportation/routes/far-stop-dialog"
import { RoutesFeatureDisabled } from "@/components/transportation/routes/route-disabled"
import {
  useAddRouteStop,
  useAttachRouteVehicle,
  useDetachRouteVehicle,
  usePickupPoints,
  useRemoveRouteStop,
  useRoute,
  useRouteSuggestions,
  useUpdateRoute,
  useVehicles,
} from "@/hooks/use-transportation"
import { usePermission } from "@/hooks/use-permission"
import { isPublicTransportRoutesEnabled } from "@/lib/transport/public-flags"
import { farStopWarning, farWarnStorageKey, formatDurationSeconds, formatMeters, haversineKm, roundKm } from "@/lib/transport/geo"
import {
  minutesToTimeInput,
  suggestPickupTimes,
  timeInputToMinutes,
} from "@/lib/transport/schedule"
import { ArrowLeft, Bus, Clock, Loader2, MapPin, Route, Save, Trash2, X } from "lucide-react"
import { toast } from "@/components/ui/sonner"
import type { PickupPoint, TransportRouteStop } from "@/lib/api/transportation"

export default function EditTransportRoutePage() {
  const router = useRouter()
  const params = useParams()
  const id = String(params.id || "")
  const routesEnabled = isPublicTransportRoutesEnabled()
  const canWrite = usePermission("transport:write")

  const { data: route, isLoading } = useRoute(id)
  const { data: suggestions = [] } = useRouteSuggestions(routesEnabled ? id : "")
  const { data: pickupPointsData } = usePickupPoints()
  const { data: vehiclesData } = useVehicles()
  const updateRoute = useUpdateRoute()
  const addStop = useAddRouteStop()
  const removeStop = useRemoveRouteStop()
  const attachVehicle = useAttachRouteVehicle()
  const detachVehicle = useDetachRouteVehicle()

  const pickupPoints: PickupPoint[] = pickupPointsData || []
  const vehicles = vehiclesData || []

  const [name, setName] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [vehicleId, setVehicleId] = useState("")
  const [saving, setSaving] = useState(false)
  const [pendingPickupId, setPendingPickupId] = useState<string | null>(null)
  const [farPrompt, setFarPrompt] = useState<(FarStopPrompt & { chosenId: string; nearerId: string }) | null>(null)
  const [pickupDepart, setPickupDepart] = useState<string | null>(null)
  const [dropDepart, setDropDepart] = useState<string | null>(null)
  const [stopTimes, setStopTimes] = useState<Record<string, { pickup?: string; drop?: string }>>({})

  const formName = name ?? route?.name ?? ""
  const formStatus = status ?? route?.status ?? "draft"
  const formPickupDepart = pickupDepart ?? minutesToTimeInput(route?.pickupDepartAt)
  const formDropDepart = dropDepart ?? minutesToTimeInput(route?.dropDepartAt)
  const stops = route?.stops || []
  const routeVehicles = route?.vehicles || []
  const demand = route?.demand

  const lastVertex = useMemo(() => {
    const last = stops[stops.length - 1]?.pickupPoint
    if (last) return { lat: last.latitude, lng: last.longitude, name: last.name }
    if (route) return { lat: route.startLatitude, lng: route.startLongitude, name: route.startName }
    return null
  }, [route, stops])

  const stopIds = useMemo(() => new Set(stops.map((stop) => stop.pickupPointId)), [stops])
  const nearerSuggestion = suggestions[0] || null

  const distanceById = useMemo(() => {
    if (!lastVertex) return {}
    const next: Record<string, number> = {}
    for (const point of pickupPoints) {
      next[point.id] = roundKm(haversineKm(lastVertex.lat, lastVertex.lng, point.latitude, point.longitude))
    }
    return next
  }, [lastVertex, pickupPoints])

  const markers: TransportMapMarker[] = useMemo(() => {
    if (!route) return []
    const list: TransportMapMarker[] = [
      {
        id: "start",
        lat: route.startLatitude,
        lng: route.startLongitude,
        title: route.startName,
        label: "S",
        kind: "start",
        fit: true,
      },
    ]
    stops.forEach((stop, index) => {
      if (!stop.pickupPoint) return
      list.push({
        id: `stop-${stop.id}`,
        lat: stop.pickupPoint.latitude,
        lng: stop.pickupPoint.longitude,
        title: stop.pickupPoint.name,
        label: String(index + 1),
        kind: "stop",
        fit: true,
      })
    })
    for (const point of pickupPoints) {
      if (!point.isActive || stopIds.has(point.id)) continue
      if (route.startPickupPointId && point.id === route.startPickupPointId) continue
      list.push({
        id: `pickup-${point.id}`,
        lat: point.latitude,
        lng: point.longitude,
        title: point.route ? `${point.name} (already on ${point.route.name})` : point.name,
        label: String(point.name.slice(0, 1).toUpperCase()),
        kind: point.route ? "pickup-routed" : "pickup",
        disabled: Boolean(point.route),
        fit: false,
      })
    }
    return list
  }, [route, stops, pickupPoints, stopIds])

  const polylines: TransportMapPolyline[] = useMemo(
    () =>
      stops
        .filter((stop) => stop.encodedPolyline)
        .map((stop) => ({
          id: stop.id,
          encoded: stop.encodedPolyline as string,
          color: "#2563eb",
        })),
    [stops],
  )

  const attachedIds = useMemo(() => new Set(routeVehicles.map((row) => row.vehicleId)), [routeVehicles])
  const availableVehicles = vehicles.filter((vehicle) => vehicle.status === "active" && !attachedIds.has(vehicle.id))

  if (!routesEnabled) return <RoutesFeatureDisabled />

  const commitStop = async (pickupPointId: string) => {
    setPendingPickupId(pickupPointId)
    try {
      await addStop.mutateAsync({ id, pickupPointId, confirmFar: true })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to add stop")
    } finally {
      setPendingPickupId(null)
    }
  }

  const requestAddStop = async (point: PickupPoint) => {
    if (!canWrite) return
    if (point.route && point.route.id !== id) {
      toast.error(`This pickup is already on ${point.route.name}.`)
      return
    }
    if (stopIds.has(point.id)) {
      toast.error("This pickup point is already a stop on this route.")
      return
    }

    const dismissed =
      typeof window !== "undefined" && window.sessionStorage.getItem(farWarnStorageKey(id))
    const chosenKm = distanceById[point.id]
    const nearestKm = nearerSuggestion ? nearerSuggestion.distanceKm : null
    const warning =
      nearerSuggestion && nearerSuggestion.id !== point.id
        ? farStopWarning({ chosenKm, nearestKm })
        : null

    if (warning && !dismissed && nearerSuggestion) {
      setFarPrompt({
        chosenId: point.id,
        chosenName: point.name,
        nearerId: nearerSuggestion.id,
        nearerName: nearerSuggestion.name,
        chosenKm: warning.chosenKm,
        nearerKm: warning.nearestKm,
      })
      return
    }

    await commitStop(point.id)
  }

  const stopPickupInput = (stop: TransportRouteStop) =>
    stopTimes[stop.id]?.pickup ?? minutesToTimeInput(stop.pickupArriveAt)
  const stopDropInput = (stop: TransportRouteStop) =>
    stopTimes[stop.id]?.drop ?? minutesToTimeInput(stop.dropArriveAt)

  const patchStopTime = (stopId: string, field: "pickup" | "drop", value: string) => {
    setStopTimes((current) => ({
      ...current,
      [stopId]: { ...current[stopId], [field]: value },
    }))
  }

  const onSuggestPickupTimes = () => {
    const depart = timeInputToMinutes(formPickupDepart)
    if (depart == null) {
      toast.error("Set the morning departure first.")
      return
    }
    const suggested = suggestPickupTimes({
      departAt: depart,
      stops: stops.map((stop) => ({ id: stop.id, durationSeconds: stop.durationSeconds })),
    })
    setStopTimes((current) => {
      const next = { ...current }
      for (const [stopId, mins] of Object.entries(suggested)) {
        next[stopId] = { ...next[stopId], pickup: minutesToTimeInput(mins) }
      }
      return next
    })
    toast.success("Suggested pickup times from the drive hops. Adjust if the school wants a later stop.")
  }

  const onSaveDetails = async () => {
    if (!formName.trim()) {
      toast.error("Route name is required")
      return
    }
    setSaving(true)
    try {
      await updateRoute.mutateAsync({
        id,
        data: {
          name: formName.trim(),
          status: formStatus,
          pickupDepartAt: timeInputToMinutes(formPickupDepart),
          dropDepartAt: timeInputToMinutes(formDropDepart),
          stops: stops.map((stop) => ({
            id: stop.id,
            pickupArriveAt: timeInputToMinutes(stopPickupInput(stop)),
            dropArriveAt: timeInputToMinutes(stopDropInput(stop)),
          })),
        },
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update route")
    } finally {
      setSaving(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!route) {
    return (
      <div className="space-y-6">
        <Breadcrumbs
          items={[
            { label: "Transportation", href: "/transportation" },
            { label: "Routes", href: "/transportation/routes" },
            { label: "Not found" },
          ]}
        />
        <PageHeader title="Route not found" description="This route does not exist or is no longer available.">
          <Button variant="outline" onClick={() => router.push("/transportation/routes")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </PageHeader>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Transportation", href: "/transportation" },
          { label: "Routes", href: "/transportation/routes" },
          { label: route.name },
        ]}
      />
      <PageHeader title={route.name} description="Add the next stop. The list on the left is the source of truth.">
        <Button variant="outline" onClick={() => router.push("/transportation/routes")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
      </PageHeader>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
          <div className="space-y-6">
            <Card>
              <CardHeader className="px-6 py-4">
                <div className="flex items-center gap-2">
                  <Route className="h-5 w-5 text-primary" />
                  <span className="font-semibold">Details</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 px-6 pb-6 pt-0">
                <div className="space-y-2">
                  <Label htmlFor="name">Route name *</Label>
                  <Input
                    id="name"
                    value={formName}
                    maxLength={80}
                    disabled={!canWrite}
                    onChange={(event) => setName(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select value={formStatus} onValueChange={setStatus} disabled={!canWrite}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="pickupDepart">Morning pickup leaves</Label>
                    <Input
                      id="pickupDepart"
                      type="time"
                      value={formPickupDepart}
                      disabled={!canWrite}
                      onChange={(event) => setPickupDepart(event.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="dropDepart">Afternoon drop leaves</Label>
                    <Input
                      id="dropDepart"
                      type="time"
                      value={formDropDepart}
                      disabled={!canWrite}
                      onChange={(event) => setDropDepart(event.target.value)}
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Published times — the bus can still run late. Parents see these as the expected arrival.
                </p>
                {canWrite ? (
                  <Button onClick={onSaveDetails} disabled={saving}>
                    {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    Save details
                  </Button>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="px-6 py-4">
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-primary" />
                  <span className="font-semibold">Stops</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 px-6 pb-6 pt-0">
                {canWrite && stops.length > 0 ? (
                  <Button type="button" variant="outline" size="sm" onClick={onSuggestPickupTimes}>
                    <Clock className="mr-2 h-4 w-4" />
                    Suggest pickup times
                  </Button>
                ) : null}
                <ol className="space-y-2">
                  <li className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
                    <span className="text-xs font-medium uppercase text-muted-foreground">Start</span>
                    <p className="font-medium">{route.startName}</p>
                    <p className="text-xs text-muted-foreground">
                      Pickup leaves {formPickupDepart || "—"} · Drop leaves {formDropDepart || "—"}
                    </p>
                  </li>
                  {stops.map((stop, index) => (
                    <li key={stop.id} className="rounded-md border px-3 py-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium">
                            {index + 1}. {stop.pickupPoint?.name || "Stop"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatMeters(stop.distanceMeters)} · {formatDurationSeconds(stop.durationSeconds)}
                          </p>
                        </div>
                        {canWrite ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={removeStop.isPending}
                            onClick={() => removeStop.mutate({ id, stopId: stop.id })}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        ) : null}
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Pickup</Label>
                          <Input
                            type="time"
                            value={stopPickupInput(stop)}
                            disabled={!canWrite}
                            onChange={(event) => patchStopTime(stop.id, "pickup", event.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Drop</Label>
                          <Input
                            type="time"
                            value={stopDropInput(stop)}
                            disabled={!canWrite}
                            onChange={(event) => patchStopTime(stop.id, "drop", event.target.value)}
                          />
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>

                {canWrite ? (
                  <>
                    <div className="space-y-2">
                      <p className="text-sm font-medium">What&apos;s the next stop?</p>
                      {suggestions.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No unused pickup points left to add.</p>
                      ) : (
                        <div className="space-y-2">
                          {suggestions.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              disabled={pendingPickupId === item.id}
                              onClick={() => {
                                const point = pickupPoints.find((p) => p.id === item.id)
                                if (point) void requestAddStop(point)
                              }}
                              className="flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm hover:bg-accent"
                            >
                              <span className="font-medium">{item.name}</span>
                              <span className="text-xs text-muted-foreground">{item.distanceKm.toFixed(1)} km</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <PickupSearch
                      points={pickupPoints.filter((point) => point.isActive)}
                      query={search}
                      onQueryChange={setSearch}
                      onSelect={(point) => void requestAddStop(point)}
                      excludeIds={stopIds}
                      distanceById={distanceById}
                      placeholder="Search a farther stop by name"
                    />
                  </>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="px-6 py-4">
                <div className="flex items-center gap-2">
                  <Bus className="h-5 w-5 text-primary" />
                  <span className="font-semibold">Vehicle pool</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 px-6 pb-6 pt-0">
                <p className="text-sm text-muted-foreground">
                  {demand
                    ? `${demand.activeStudents} student(s) on these stops · ${demand.attachedSeats} seat(s) attached`
                    : "Attach buses when you have them. Demand is informational."}
                </p>
                {demand && demand.activeStudents > demand.attachedSeats ? (
                  <p className="text-sm text-amber-600">
                    Not enough seats for the students already assigned to these stops.
                  </p>
                ) : null}
                <ul className="space-y-2">
                  {routeVehicles.map((row) => (
                    <li key={row.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                      <span>
                        {row.vehicle?.name || "Vehicle"}
                        {row.vehicle?.registrationNumber ? ` · ${row.vehicle.registrationNumber}` : ""}
                      </span>
                      {canWrite ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={detachVehicle.isPending}
                          onClick={() => detachVehicle.mutate({ id, vehicleId: row.vehicleId })}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
                {canWrite ? (
                  <div className="flex gap-2">
                    <Select value={vehicleId || "__none"} onValueChange={(value) => setVehicleId(value === "__none" ? "" : value)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Attach a vehicle" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none">Select vehicle</SelectItem>
                        {availableVehicles.map((vehicle) => (
                          <SelectItem key={vehicle.id} value={vehicle.id}>
                            {vehicle.name}
                            {vehicle.registrationNumber ? ` (${vehicle.registrationNumber})` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      disabled={!vehicleId || attachVehicle.isPending}
                      onClick={async () => {
                        await attachVehicle.mutateAsync({ id, vehicleId })
                        setVehicleId("")
                      }}
                    >
                      Attach
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>

          <TransportMap
            className="min-h-[560px] lg:sticky lg:top-24"
            markers={markers}
            polylines={polylines}
            fallbackPath={[
              { lat: route.startLatitude, lng: route.startLongitude },
              ...stops
                .filter((stop) => stop.pickupPoint)
                .map((stop) => ({
                  lat: stop.pickupPoint!.latitude,
                  lng: stop.pickupPoint!.longitude,
                })),
            ]}
            onMarkerClick={(marker) => {
              if (!canWrite || !marker.id.startsWith("pickup-")) return
              const pickupId = marker.id.replace("pickup-", "")
              const point = pickupPoints.find((p) => p.id === pickupId)
              if (point) void requestAddStop(point)
            }}
          />
        </div>
      </motion.div>

      <FarStopDialog
        open={Boolean(farPrompt)}
        onOpenChange={(open) => {
          if (!open) setFarPrompt(null)
        }}
        prompt={farPrompt}
        busy={Boolean(pendingPickupId)}
        onUseNearer={() => {
          const nearerId = farPrompt?.nearerId
          setFarPrompt(null)
          if (nearerId) void commitStop(nearerId)
        }}
        onAddAnyway={() => {
          if (!farPrompt) return
          if (typeof window !== "undefined") {
            window.sessionStorage.setItem(farWarnStorageKey(id), "1")
          }
          const chosenId = farPrompt.chosenId
          setFarPrompt(null)
          void commitStop(chosenId)
        }}
      />
    </div>
  )
}
