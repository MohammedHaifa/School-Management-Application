"use client"

import { Loader2, AlertTriangle } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { useDeleteRoute } from "@/hooks/use-transportation"
import type { TransportRoute } from "@/lib/api/transportation"

interface DeleteRouteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  route: TransportRoute | null
}

export function DeleteRouteDialog({ open, onOpenChange, route }: DeleteRouteDialogProps) {
  const deleteRoute = useDeleteRoute()

  if (!route) return null

  const handleDelete = async () => {
    try {
      await deleteRoute.mutateAsync(route.id)
      onOpenChange(false)
    } catch {
      // toast handled by mutation
    }
  }

  const stopCount = route._count?.stops ?? route.stops?.length ?? 0
  const vehicleCount = route._count?.vehicles ?? route.vehicles?.length ?? 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
            <div>
              <DialogTitle>Delete Route</DialogTitle>
              <DialogDescription>
                Delete <strong>{route.name}</strong>? Stops on this route will be released.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {(stopCount > 0 || vehicleCount > 0) && (
          <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
            This route has {stopCount} stop(s) and {vehicleCount} vehicle(s).
          </div>
        )}

        <div className="flex justify-end gap-3 pt-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={deleteRoute.isPending}>
            Cancel
          </Button>
          <Button type="button" variant="destructive" onClick={handleDelete} disabled={deleteRoute.isPending}>
            {deleteRoute.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Delete Route
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
