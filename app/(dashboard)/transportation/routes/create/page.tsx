"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { TransportMap, type TransportMapMarker } from "@/components/transportation/maps/transport-map"
import { PickupSearch } from "@/components/transportation/routes/pickup-search"
import { FarStopDialog, type FarStopPrompt } from "@/components/transportation/routes/far-stop-dialog"
import { RoutesFeatureDisabled } from "@/components/transportation/routes/route-disabled"
import { useCreateRoute, usePickupPoints } from "@/hooks/use-transportation"
import { addRouteStop } from "@/lib/api/transportation"
import { isPublicTransportRoutesEnabled } from "@/lib/transport/public-flags"
import { farStopWarning, haversineKm, roundKm } from "@/lib/transport/geo"
import { ArrowLeft, Loader2, MapPin, Route, Save, Trash2, X } from "lucide-react"
import { toast } from "@/components/ui/sonner"
import type { PickupPoint } from "@/lib/api/transportation"

type StartChoice =
  | { kind: "pickup"; point: PickupPoint }
  | { kind: "map"; name: string; latitude: number; longitude: number }

export default function CreateTransportRoutePage() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const routesEnabled = isPublicTransportRoutesEnabled()
  const createRoute = useCreateRoute()
  const { data: pickupPointsData } = usePickupPoints()
  const pickupPoints: PickupPoint[] = pickupPointsData || []

  const [name, setName] = useState("")
  const [startName, setStartName] = useState("")
  const [startSearch, setStartSearch] = useState("")
  const [start, setStart] = useState<StartChoice | null>(null)
  const [draftStops, setDraftStops] = useState<PickupPoint[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [farPrompt, setFarPrompt] = useState<(FarStopPrompt & { chosenId: string; nearerId: string }) | null>(null)
  const [savedRouteId, setSavedRouteId] = useState<string | null>(null)

  const startPickupId = start?.kind === "pickup" ? start.point.id : null
  const draftIds = useMemo(() => new Set(draftStops.map((stop) => stop.id)), [draftStops])
  const excludeIds = useMemo(() => {
    const ids = new Set(draftIds)
    if (startPickupId) ids.add(startPickupId)
    return ids
  }, [draftIds, startPickupId])

  const lastVertex = useMemo(() => {
    const last = draftStops[draftStops.length - 1]
    if (last) return { lat: last.latitude, lng: last.longitude }
    if (start?.kind === "pickup") return { lat: start.point.latitude, lng: start.point.longitude }
    if (start?.kind === "map") return { lat: start.latitude, lng: start.longitude }
    return null
  }, [draftStops, start])

  const unusedForSuggest = useMemo(
    () => pickupPoints.filter((point) => point.isActive && !point.route && !excludeIds.has(point.id)),
    [pickupPoints, excludeIds],
  )

  const nearerUnused = useMemo(() => {
    if (!lastVertex || unusedForSuggest.length === 0) return null
    return unusedForSuggest
      .map((point) => ({
        point,
        distanceKm: roundKm(haversineKm(lastVertex.lat, lastVertex.lng, point.latitude, point.longitude)),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)[0]
  }, [lastVertex, unusedForSuggest])

  const distanceById = useMemo(() => {
    if (!lastVertex) return {}
    const next: Record<string, number> = {}
    for (const point of pickupPoints) {
      next[point.id] = roundKm(haversineKm(lastVertex.lat, lastVertex.lng, point.latitude, point.longitude))
    }
    return next
  }, [lastVertex, pickupPoints])

  const markers: TransportMapMarker[] = useMemo(() => {
    const used = excludeIds
    const list: TransportMapMarker[] = pickupPoints
      .filter((point) => point.isActive && !used.has(point.id))
      .map((point) => ({
        id: `pickup-${point.id}`,
        lat: point.latitude,
        lng: point.longitude,
        title: point.route ? `${point.name} (already on ${point.route.name})` : point.name,
        label: point.name.slice(0, 1).toUpperCase(),
        kind: point.route ? "pickup-routed" : "pickup",
        disabled: Boolean(point.route),
        fit: false,
      }))

    if (start?.kind === "pickup") {
      list.push({
        id: "start",
        lat: start.point.latitude,
        lng: start.point.longitude,
        title: start.point.name,
        label: "S",
        kind: "start",
        fit: true,
      })
    } else if (start?.kind === "map") {
      list.push({
        id: "start",
        lat: start.latitude,
        lng: start.longitude,
        title: start.name,
        label: "S",
        kind: "start",
        fit: true,
      })
    }
    draftStops.forEach((point, index) => {
      list.push({
        id: `draft-${point.id}`,
        lat: point.latitude,
        lng: point.longitude,
        title: point.name,
        label: String(index + 1),
        kind: "stop",
        fit: true,
      })
    })
    return list
  }, [pickupPoints, start, draftStops, excludeIds])

  if (!routesEnabled) return <RoutesFeatureDisabled />

  const appendDraftStop = (point: PickupPoint) => {
    setDraftStops((prev) => [...prev, point])
  }

  const requestAddPickup = (point: PickupPoint) => {
    if (point.route) {
      toast.error(`That pickup is already a stop on ${point.route.name}.`)
      return
    }
    if (!start) {
      setStart({ kind: "pickup", point })
      setStartName(point.name)
      setErrors((prev) => ({ ...prev, start: "" }))
      return
    }
    if (startPickupId === point.id) {
      toast.error("That pickup is already the start of this route.")
      return
    }
    if (draftIds.has(point.id)) {
      toast.error("That pickup is already on this route.")
      return
    }

    const warning =
      nearerUnused && nearerUnused.point.id !== point.id
        ? farStopWarning({
            chosenKm: distanceById[point.id],
            nearestKm: nearerUnused.distanceKm,
          })
        : null
    if (warning && nearerUnused) {
      setFarPrompt({
        chosenId: point.id,
        chosenName: point.name,
        nearerId: nearerUnused.point.id,
        nearerName: nearerUnused.point.name,
        chosenKm: warning.chosenKm,
        nearerKm: warning.nearestKm,
      })
      return
    }
    void persistStop(point)
  }

  const buildStartPayload = () => {
    if (!start) return null
    return start.kind === "pickup"
      ? {
          name: name.trim() || "Untitled route",
          startName: start.point.name,
          startAddress: start.point.address,
          startLatitude: start.point.latitude,
          startLongitude: start.point.longitude,
          startPickupPointId: start.point.id,
        }
      : {
          name: name.trim() || "Untitled route",
          startName: startName.trim() || "Start",
          startLatitude: start.latitude,
          startLongitude: start.longitude,
        }
  }

  const persistStop = async (point: PickupPoint) => {
    appendDraftStop(point)
    try {
      let routeId = savedRouteId
      if (!routeId) {
        if (!name.trim()) {
          toast.error("Name the route first, then add more stops.")
          return
        }
        const payload = buildStartPayload()
        if (!payload) return
        const created = await createRoute.mutateAsync(payload)
        routeId = created.data?.id || null
        if (!routeId) return
        setSavedRouteId(routeId)
      }
      await addRouteStop(routeId, { pickupPointId: point.id, confirmFar: true })
      await queryClient.invalidateQueries({ queryKey: ["transport-route", routeId] })
      await queryClient.invalidateQueries({ queryKey: ["pickup-points"] })
      router.replace(`/transportation/routes/${routeId}/edit`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Stop was added on the map. Driving path could not be saved yet.")
    }
  }

  const validate = () => {
    const next: Record<string, string> = {}
    if (!name.trim()) next.name = "Route name is required"
    if (!start) next.start = "Pick a start from the list or click the map"
    if (start?.kind === "map" && !startName.trim()) next.startName = "Start name is required"
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const onSubmit = async () => {
    if (!validate() || !start) return
    setIsSubmitting(true)
    try {
      const payload =
        start.kind === "pickup"
          ? {
              name: name.trim(),
              startName: start.point.name,
              startAddress: start.point.address,
              startLatitude: start.point.latitude,
              startLongitude: start.point.longitude,
              startPickupPointId: start.point.id,
            }
          : {
              name: name.trim(),
              startName: startName.trim() || "Start",
              startLatitude: start.latitude,
              startLongitude: start.longitude,
            }
      const created = await createRoute.mutateAsync(payload)
      const id = created.data?.id
      if (!id) {
        router.push("/transportation/routes")
        return
      }
      let added = 0
      for (const stop of draftStops) {
        try {
          await addRouteStop(id, { pickupPointId: stop.id, confirmFar: true })
          added += 1
        } catch (error) {
          toast.error(
            error instanceof Error
              ? `Stopped after ${added} stop(s): ${error.message}`
              : `Stopped after ${added} stop(s).`,
          )
          break
        }
      }
      await queryClient.invalidateQueries({ queryKey: ["transport-routes"] })
      await queryClient.invalidateQueries({ queryKey: ["transport-route", id] })
      await queryClient.invalidateQueries({ queryKey: ["pickup-points"] })
      router.push(`/transportation/routes/${id}/edit`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create route")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Transportation", href: "/transportation" },
          { label: "Routes", href: "/transportation/routes" },
          { label: "Create" },
        ]}
      />
      <PageHeader
        title="Create Route"
        description="First click is the start. Each later click adds the next stop — it does not replace the previous one."
      >
        <Button variant="outline" onClick={() => router.push("/transportation/routes")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
      </PageHeader>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <div className="space-y-6">
            <Card>
              <CardHeader className="px-6 py-4">
                <div className="flex items-center gap-2">
                  <Route className="h-5 w-5 text-primary" />
                  <span className="font-semibold">Route</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 px-6 pb-6 pt-0">
                <div className="space-y-2">
                  <Label htmlFor="name">Route name *</Label>
                  <Input
                    id="name"
                    placeholder="e.g. North corridor"
                    maxLength={80}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                  {errors.name ? <p className="text-sm text-destructive">{errors.name}</p> : null}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="px-6 py-4">
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-primary" />
                  <span className="font-semibold">Start</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 px-6 pb-6 pt-0">
                <p className="text-sm text-muted-foreground">
                  Click a marker or a name to add it. The first point is the start; later points stay on the list in order.
                </p>
                <ol className="space-y-2">
                  {start ? (
                    <li className="flex items-start justify-between rounded-md border bg-muted/30 px-3 py-2">
                      <div>
                        <span className="text-xs font-medium uppercase text-muted-foreground">Start</span>
                        <p className="font-medium">
                          {start.kind === "pickup" ? start.point.name : startName || "Map pin"}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setStart(null)
                          setDraftStops([])
                        }}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </li>
                  ) : (
                    <li className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
                      No start yet — click the first pickup.
                    </li>
                  )}
                  {draftStops.map((stop, index) => (
                    <li key={stop.id} className="flex items-start justify-between rounded-md border px-3 py-2">
                      <div>
                        <p className="text-sm font-medium">
                          {index + 1}. {stop.name}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setDraftStops((prev) => prev.filter((item) => item.id !== stop.id))}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ol>
                {start?.kind === "map" ? (
                  <div className="space-y-2">
                    <Label htmlFor="startName">Start name *</Label>
                    <Input
                      id="startName"
                      placeholder="e.g. School gate"
                      value={startName}
                      onChange={(event) => setStartName(event.target.value)}
                    />
                    {errors.startName ? <p className="text-sm text-destructive">{errors.startName}</p> : null}
                  </div>
                ) : null}
                <PickupSearch
                  points={pickupPoints.filter((point) => point.isActive)}
                  query={startSearch}
                  onQueryChange={setStartSearch}
                  onSelect={requestAddPickup}
                  excludeIds={excludeIds}
                  distanceById={start ? distanceById : undefined}
                  placeholder={start ? "Search the next stop by name" : "Search the start pickup by name"}
                />
                {errors.start ? <p className="text-sm text-destructive">{errors.start}</p> : null}
              </CardContent>
            </Card>

            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => router.push("/transportation/routes")}>
                Cancel
              </Button>
              <Button onClick={onSubmit} disabled={isSubmitting}>
                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Save and add stops
              </Button>
            </div>
          </div>

          <TransportMap
            className="min-h-[480px] lg:sticky lg:top-24"
            markers={markers}
            fallbackPath={[
              ...(start?.kind === "pickup"
                ? [{ lat: start.point.latitude, lng: start.point.longitude }]
                : start?.kind === "map"
                  ? [{ lat: start.latitude, lng: start.longitude }]
                  : []),
              ...draftStops.map((stop) => ({ lat: stop.latitude, lng: stop.longitude })),
            ]}
            onMapClick={({ lat, lng }) => {
              if (start) return
              setStart({
                kind: "map",
                name: startName || "Start",
                latitude: lat,
                longitude: lng,
              })
              if (!startName) setStartName("Start")
              setErrors((prev) => ({ ...prev, start: "" }))
            }}
            onMarkerClick={(marker) => {
              if (!marker.id.startsWith("pickup-")) return
              const pickupId = marker.id.replace("pickup-", "")
              const point = pickupPoints.find((p) => p.id === pickupId)
              if (point) requestAddPickup(point)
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
        onUseNearer={() => {
          const nearer = pickupPoints.find((point) => point.id === farPrompt?.nearerId)
          setFarPrompt(null)
          if (nearer) appendDraftStop(nearer)
        }}
        onAddAnyway={() => {
          const chosen = pickupPoints.find((point) => point.id === farPrompt?.chosenId)
          setFarPrompt(null)
          if (chosen) appendDraftStop(chosen)
        }}
      />
    </div>
  )
}
