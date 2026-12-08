"use client"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Route } from "lucide-react"
import { format } from "date-fns"
import { formatClockMinutes } from "@/lib/transport/schedule"
import type { TransportRoute } from "@/lib/api/transportation"

interface ViewRouteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  route: TransportRoute | null
}

export function ViewRouteDialog({ open, onOpenChange, route }: ViewRouteDialogProps) {
  if (!route) return null

  const stopCount = route._count?.stops ?? route.stops?.length ?? 0
  const vehicleCount = route._count?.vehicles ?? route.vehicles?.length ?? 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10">
              <Route className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>{route.name}</DialogTitle>
              <DialogDescription>Route details</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Status</p>
            <Badge variant={route.status === "active" ? "default" : "secondary"} className="capitalize">
              {route.status}
            </Badge>
          </div>

          <Separator />

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Start</p>
            <p className="font-medium">{route.startName}</p>
            <p className="font-mono text-xs text-muted-foreground">
              {route.startLatitude.toFixed(5)}, {route.startLongitude.toFixed(5)}
            </p>
          </div>

          <Separator />

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Stops</p>
              <p className="font-medium">{stopCount}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Vehicles</p>
              <p className="font-medium">{vehicleCount}</p>
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Morning pickup leaves</p>
              <p className="font-medium">{formatClockMinutes(route.pickupDepartAt) || "Not set"}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Afternoon drop leaves</p>
              <p className="font-medium">{formatClockMinutes(route.dropDepartAt) || "Not set"}</p>
            </div>
          </div>

          {route.stops && route.stops.length > 0 ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Expected at each stop</p>
              <ul className="space-y-1 text-sm">
                {route.stops.map((stop, index) => (
                  <li key={stop.id} className="flex items-start justify-between gap-3">
                    <span>
                      {index + 1}. {stop.pickupPoint?.name || "Stop"}
                    </span>
                    <span className="text-muted-foreground">
                      {formatClockMinutes(stop.pickupArriveAt) || "—"} / {formatClockMinutes(stop.dropArriveAt) || "—"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <Separator />
          <p className="text-sm text-muted-foreground">
            Created: {format(new Date(route.createdAt), "MMM d, yyyy")}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
