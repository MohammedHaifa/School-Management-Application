"use client"

import { useMemo, useState } from "react"
import { motion } from "framer-motion"
import Link from "next/link"
import { ArrowLeft, Bus, Clock, Loader2, MapPin, UserRound } from "lucide-react"
import { applyDelayMinutes, formatClockMinutes, tripDelayMinutes } from "@/lib/transport/schedule"
import { useChildTransportLive, useChildrenTransport, type ChildTransport } from "@/hooks/use-parent-portal"
import { TransportMap } from "@/components/transportation/maps/transport-map"
import { isPublicTransportLiveEnabled } from "@/lib/transport/public-flags"
import { cn } from "@/lib/utils"

export default function ParentTransportPage() {
  const [selectedChildIndex, setSelectedChildIndex] = useState(0)
  const { data, isLoading } = useChildrenTransport()
  const children: ChildTransport[] = data ?? []
  const selected = children[selectedChildIndex] ?? null
  const liveEnabled = isPublicTransportLiveEnabled()
  const { data: live } = useChildTransportLive(liveEnabled ? selected?.enrollmentId : null)
  const tripInProgress = live?.status === "in_progress" || selected?.trip?.status === "in_progress"
  const signal = live?.signal || selected?.trip?.signal || "none"
  const tripDirection = selected?.trip?.direction === "drop" ? "drop" : "pickup"
  const delayMinutes = tripInProgress
    ? tripDelayMinutes(
        selected?.trip?.startedAt,
        tripDirection === "drop" ? selected?.schedule?.dropDepartAt : selected?.schedule?.pickupDepartAt,
      )
    : 0
  const pickupShown =
    tripInProgress && tripDirection === "pickup" && delayMinutes
      ? applyDelayMinutes(selected?.schedule?.pickupArriveAt, delayMinutes)
      : selected?.schedule?.pickupArriveAt
  const dropShown =
    tripInProgress && tripDirection === "drop" && delayMinutes
      ? applyDelayMinutes(selected?.schedule?.dropArriveAt, delayMinutes)
      : selected?.schedule?.dropArriveAt
  const showMap = Boolean(
    liveEnabled &&
      selected?.assigned &&
      selected.vehicle &&
      tripInProgress &&
      (live?.latitude != null || live?.encodedPolyline),
  )

  const subtitle = useMemo(() => {
    if (!selected) return "Pickup, vehicle, and driver"
    return [selected.gradeName, selected.sectionName ? `Sec ${selected.sectionName}` : null]
      .filter(Boolean)
      .join(" · ") || "Pickup, vehicle, and driver"
  }, [selected])

  return (
    <div className="space-y-6 pb-16 md:pb-8">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center gap-3"
      >
        <Link
          href="/parent-portal"
          className="h-10 w-10 rounded-xl bg-muted/50 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Transport</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>
        </div>
      </motion.div>

      {isLoading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-10 w-10 text-primary/60 animate-spin" />
        </div>
      ) : children.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center rounded-2xl border border-dashed border-border/60 bg-card/40">
          <Bus className="h-12 w-12 text-muted-foreground/40 mb-4" />
          <h3 className="text-lg font-medium text-muted-foreground">No children linked</h3>
        </div>
      ) : (
        <>
          {children.length > 1 ? (
            <div className="flex flex-wrap gap-2">
              {children.map((child, idx) => (
                <button
                  key={child.studentId}
                  type="button"
                  onClick={() => setSelectedChildIndex(idx)}
                  className={cn(
                    "rounded-full px-4 py-1.5 text-sm font-medium border transition-colors",
                    idx === selectedChildIndex
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card/60 text-muted-foreground border-border/50 hover:bg-muted",
                  )}
                >
                  {child.studentName}
                </button>
              ))}
            </div>
          ) : null}

          {selected && !selected.assigned ? (
            <div className="rounded-2xl border border-dashed border-border/60 bg-card/40 py-16 text-center">
              <Bus className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">
                {selected.studentName} is not assigned to school transport yet.
              </p>
            </div>
          ) : null}

          {selected?.assigned ? (
            <motion.div
              key={selected.studentId}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
              <div className="rounded-2xl border border-border/50 bg-card/50 p-4 space-y-2">
                <div className="flex items-center gap-2 text-muted-foreground text-xs uppercase tracking-wide">
                  <MapPin className="h-4 w-4" />
                  Pickup
                </div>
                <p className="font-medium">{selected.pickupPoint?.name || "—"}</p>
                {selected.pickupPoint?.address ? (
                  <p className="text-sm text-muted-foreground">{selected.pickupPoint.address}</p>
                ) : null}
              </div>
              <div className="rounded-2xl border border-border/50 bg-card/50 p-4 space-y-2">
                <div className="flex items-center gap-2 text-muted-foreground text-xs uppercase tracking-wide">
                  <Clock className="h-4 w-4" />
                  Expected
                </div>
                <p className="font-medium">
                  Pickup {formatClockMinutes(pickupShown) || "not set"}
                </p>
                <p className="text-sm text-muted-foreground">
                  Drop {formatClockMinutes(dropShown) || "not set"}
                  {delayMinutes > 0 ? ` · running ${delayMinutes} min late` : ""}
                </p>
                {delayMinutes > 0 && tripDirection === "pickup" && selected.schedule?.pickupArriveAt != null ? (
                  <p className="text-xs text-muted-foreground">
                    Published pickup {formatClockMinutes(selected.schedule.pickupArriveAt)}
                  </p>
                ) : null}
                {delayMinutes > 0 && tripDirection === "drop" && selected.schedule?.dropArriveAt != null ? (
                  <p className="text-xs text-muted-foreground">
                    Published drop {formatClockMinutes(selected.schedule.dropArriveAt)}
                  </p>
                ) : null}
              </div>
              <div className="rounded-2xl border border-border/50 bg-card/50 p-4 space-y-2">
                <div className="flex items-center gap-2 text-muted-foreground text-xs uppercase tracking-wide">
                  <Bus className="h-4 w-4" />
                  Vehicle
                </div>
                <p className="font-medium">{selected.vehicle?.name || "Not assigned"}</p>
                <p className="text-sm text-muted-foreground">
                  {[selected.vehicle?.registrationNumber, selected.category?.name].filter(Boolean).join(" · ") ||
                    "Waiting for a vehicle"}
                </p>
              </div>
              <div className="rounded-2xl border border-border/50 bg-card/50 p-4 space-y-2">
                <div className="flex items-center gap-2 text-muted-foreground text-xs uppercase tracking-wide">
                  <UserRound className="h-4 w-4" />
                  Driver
                </div>
                <p className="font-medium">{selected.driver?.fullName || "Not assigned"}</p>
                {selected.driver?.phone ? (
                  <p className="text-sm text-muted-foreground">{selected.driver.phone}</p>
                ) : null}
              </div>
            </motion.div>
          ) : null}

          {selected?.assigned && liveEnabled ? (
            <div className="space-y-3">
              {signal === "lost" && tripInProgress ? (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
                  Signal lost. Showing the last known position.
                </div>
              ) : null}
              {showMap ? (
                <TransportMap
                  className="min-h-[360px]"
                  markers={
                    live?.latitude != null && live.longitude != null
                      ? [
                          {
                            id: "bus",
                            lat: live.latitude,
                            lng: live.longitude,
                            kind: "bus",
                            title: selected.vehicle?.name || "Bus",
                            label: "B",
                            fit: true,
                          },
                        ]
                      : []
                  }
                  polylines={
                    live?.encodedPolyline
                      ? [{ id: "route", encoded: live.encodedPolyline, color: "#2563eb" }]
                      : []
                  }
                  busPosition={
                    live?.latitude != null && live.longitude != null
                      ? { lat: live.latitude, lng: live.longitude }
                      : null
                  }
                />
              ) : (
                <div className="rounded-2xl border border-dashed border-border/60 bg-card/40 py-10 text-center text-sm text-muted-foreground">
                  {tripInProgress ? "Trip started. Waiting for the first GPS ping." : "Bus hasn't started yet."}
                </div>
              )}
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
