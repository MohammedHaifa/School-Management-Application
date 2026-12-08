"use client"

import { useEffect, useRef, useState } from "react"
import { motion } from "framer-motion"
import Link from "next/link"
import { Bus, Clock, Loader2, Users } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useEndTrip, useMyRoster, usePingTrip, useStartTrip } from "@/hooks/use-transportation"
import { usePermission } from "@/hooks/use-permission"
import { isPublicTransportLiveEnabled } from "@/lib/transport/public-flags"
import { applyDelayMinutes, formatClockMinutes, tripDelayMinutes } from "@/lib/transport/schedule"
import { ApiError } from "@/lib/api/client"
import type { TransportRosterVehicle } from "@/lib/api/transportation"

function formatStudentTime(
  vehicle: TransportRosterVehicle,
  scheduled: number | null | undefined,
  direction: "pickup" | "drop",
) {
  const trip = vehicle.currentTrip
  const liveDirection = trip?.direction === "drop" ? "drop" : "pickup"
  const depart = direction === "drop" ? vehicle.route?.dropDepartAt : vehicle.route?.pickupDepartAt
  const delay =
    trip && liveDirection === direction ? tripDelayMinutes(trip.startedAt, depart) : 0
  const shown = delay ? applyDelayMinutes(scheduled, delay) : scheduled
  const label = formatClockMinutes(shown)
  if (!label) return "—"
  if (delay > 0 && scheduled != null && shown !== scheduled) {
    return `${label} (was ${formatClockMinutes(scheduled)})`
  }
  return label
}

function formatPingAge(lastPingAt: string | null | undefined) {
  if (!lastPingAt) return "No GPS yet"
  const ageSec = Math.max(0, Math.round((Date.now() - new Date(lastPingAt).getTime()) / 1000))
  if (ageSec < 60) return `${ageSec}s ago`
  return `${Math.round(ageSec / 60)} min ago`
}

function VehicleTripControls({
  vehicle,
  canOperate,
}: {
  vehicle: TransportRosterVehicle
  canOperate: boolean
}) {
  const liveEnabled = isPublicTransportLiveEnabled()
  const startTrip = useStartTrip()
  const endTrip = useEndTrip()
  const pingTrip = usePingTrip()
  const [direction, setDirection] = useState<"pickup" | "drop">("pickup")
  const [geoError, setGeoError] = useState<string | null>(null)
  const watchRef = useRef<number | null>(null)
  const lastSentRef = useRef(0)
  const pingRef = useRef(pingTrip.mutateAsync)
  pingRef.current = pingTrip.mutateAsync
  const active = Boolean(vehicle.currentTrip)

  useEffect(() => {
    if (!liveEnabled || !canOperate || !active) {
      if (watchRef.current != null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchRef.current)
        watchRef.current = null
      }
      return
    }
    if (!navigator.geolocation) {
      setGeoError("Geolocation is not supported on this device.")
      return
    }

    watchRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        if (document.visibilityState !== "visible") return
        const now = Date.now()
        if (now - lastSentRef.current < 10_000) return
        lastSentRef.current = now
        try {
          await pingRef.current({
            vehicleId: vehicle.id,
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          })
          setGeoError(null)
        } catch (error) {
          if (error instanceof ApiError && error.status === 409) {
            if (watchRef.current != null) {
              navigator.geolocation.clearWatch(watchRef.current)
              watchRef.current = null
            }
          }
        }
      },
      (error) => {
        setGeoError(error.message || "Location permission is required to share the bus position.")
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    )

    return () => {
      if (watchRef.current != null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchRef.current)
        watchRef.current = null
      }
    }
  }, [active, canOperate, liveEnabled, vehicle.id])

  if (!liveEnabled || !canOperate) return null

  return (
    <div className="flex flex-col items-end gap-2">
      {active ? (
        <>
          <Badge>Trip in progress</Badge>
          <p className="text-xs text-muted-foreground">{formatPingAge(vehicle.currentTrip?.lastPingAt)}</p>
          <Button
            variant="outline"
            size="sm"
            disabled={endTrip.isPending}
            onClick={() => endTrip.mutate(vehicle.id)}
          >
            {endTrip.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            End trip
          </Button>
        </>
      ) : (
        <div className="flex flex-col items-end gap-2">
          <select
            className="h-8 rounded-md border bg-background px-2 text-xs"
            value={direction}
            onChange={(event) => setDirection(event.target.value === "drop" ? "drop" : "pickup")}
          >
            <option value="pickup">Morning pickup</option>
            <option value="drop">Afternoon drop</option>
          </select>
          <Button
            size="sm"
            disabled={startTrip.isPending}
            onClick={() => startTrip.mutate({ vehicleId: vehicle.id, direction })}
          >
            {startTrip.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Start trip
          </Button>
        </div>
      )}
      {geoError ? <p className="max-w-[220px] text-right text-xs text-destructive">{geoError}</p> : null}
    </div>
  )
}

export default function TransportRosterPage() {
  const { data, isLoading } = useMyRoster()
  const canWrite = usePermission("transport:write")
  const canTrip = usePermission("transport:trip")
  const roster = data || []

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Transportation", href: "/transportation" },
          { label: "My roster" },
        ]}
      />
      <PageHeader
        title="My roster"
        description="Vehicles assigned to you and the students on each bus"
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : roster.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Bus className="h-10 w-10 text-muted-foreground/50 mb-3" />
            <p className="text-sm text-muted-foreground">No vehicles assigned to you.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {roster.map((vehicle, index) => (
            <motion.div
              key={vehicle.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card>
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg">{vehicle.name}</CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                      {[
                        vehicle.registrationNumber,
                        vehicle.category?.name,
                        vehicle.route?.name,
                        `${vehicle.students.length} student${vehicle.students.length === 1 ? "" : "s"}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {vehicle.drivers.length > 0 ? (
                      <p className="text-sm text-muted-foreground mt-1">
                        Driver{vehicle.drivers.length > 1 ? "s" : ""}:{" "}
                        {vehicle.drivers.map((d) => d.fullName).filter(Boolean).join(", ")}
                      </p>
                    ) : null}
                    {vehicle.route?.pickupDepartAt != null || vehicle.route?.dropDepartAt != null ? (
                      <p className="text-sm text-muted-foreground mt-1">
                        Leaves {formatClockMinutes(vehicle.route.pickupDepartAt) || "—"} pickup ·{" "}
                        {formatClockMinutes(vehicle.route.dropDepartAt) || "—"} drop
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <VehicleTripControls vehicle={vehicle} canOperate={canWrite || canTrip} />
                    {canWrite ? (
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/transportation/vehicles/${vehicle.id}/delay`}>
                          <Clock className="mr-2 h-4 w-4" />
                          Report delay
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {vehicle.route?.stops && vehicle.route.stops.length > 0 ? (
                    <ol className="grid gap-2 sm:grid-cols-2 text-sm">
                      {vehicle.route.stops.map((stop, index) => (
                        <li key={`${stop.pickupPointId}-${index}`} className="rounded-md border px-3 py-2">
                          <p className="font-medium">
                            {index + 1}. {stop.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Pickup {formatClockMinutes(stop.pickupArriveAt) || "—"} · Drop{" "}
                            {formatClockMinutes(stop.dropArriveAt) || "—"}
                          </p>
                        </li>
                      ))}
                    </ol>
                  ) : null}
                  {vehicle.students.length === 0 ? (
                    <p className="text-sm text-muted-foreground flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      No students assigned to this vehicle.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-muted-foreground border-b">
                            <th className="py-2 pr-4 font-medium">Student</th>
                            <th className="py-2 pr-4 font-medium">Class</th>
                            <th className="py-2 pr-4 font-medium">Pickup</th>
                            <th className="py-2 pr-4 font-medium">Pickup time</th>
                            <th className="py-2 font-medium">Drop time</th>
                          </tr>
                        </thead>
                        <tbody>
                          {vehicle.students.map((student) => (
                            <tr key={student.assignmentId} className="border-b last:border-0">
                              <td className="py-2 pr-4">
                                {student.studentName}
                                {student.rollNumber ? (
                                  <span className="text-muted-foreground"> · {student.rollNumber}</span>
                                ) : null}
                              </td>
                              <td className="py-2 pr-4 text-muted-foreground">
                                {[student.gradeName, student.sectionName].filter(Boolean).join(" · ") || "—"}
                              </td>
                              <td className="py-2 pr-4">{student.pickupPoint || "—"}</td>
                              <td className="py-2 pr-4 text-muted-foreground">
                                {formatStudentTime(vehicle, student.pickupArriveAt, "pickup")}
                              </td>
                              <td className="py-2 text-muted-foreground">
                                {formatStudentTime(vehicle, student.dropArriveAt, "drop")}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}
