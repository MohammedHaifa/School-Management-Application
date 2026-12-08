"use client"

import { useMemo, useState } from "react"
import { motion } from "framer-motion"
import { MapPin, Eye, Pencil, Trash2, Plus, ChevronDown, FolderPlus } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { usePickupPoints, usePickupAreas, useCreatePickupArea, useUpdatePickupArea, useDeletePickupArea, useAssignPickupPointsToArea, useUpdatePickupPoint } from "@/hooks/use-transportation"
import { usePermission } from "@/hooks/use-permission"
import { ViewPickupPointDialog } from "@/components/transportation/pickup-points/view-pickup-point-dialog"
import { DeletePickupPointDialog } from "@/components/transportation/pickup-points/delete-pickup-point-dialog"
import { TransportMap, type TransportMapMarker } from "@/components/transportation/maps/transport-map"
import { parseRequiredCoordinate } from "@/lib/transport/form-options"
import { cn } from "@/lib/utils"
import type { PickupArea, PickupPoint } from "@/lib/api/transportation"
import { toast } from "@/components/ui/sonner"
import Link from "next/link"

export default function PickupPointsPage() {
  const { data: pointsData, isLoading } = usePickupPoints()
  const { data: areasData } = usePickupAreas()
  const createArea = useCreatePickupArea()
  const updateArea = useUpdatePickupArea()
  const deleteArea = useDeletePickupArea()
  const assignToArea = useAssignPickupPointsToArea()
  const updatePoint = useUpdatePickupPoint()
  const canWrite = usePermission("transport:write")

  const [viewOpen, setViewOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [selected, setSelected] = useState<PickupPoint | null>(null)
  const [openAreas, setOpenAreas] = useState<Record<string, boolean>>({ ungrouped: true })
  const [newAreaOpen, setNewAreaOpen] = useState(false)
  const [editingArea, setEditingArea] = useState<PickupArea | null>(null)
  const [newAreaName, setNewAreaName] = useState("")
  const [areaLatitude, setAreaLatitude] = useState("")
  const [areaLongitude, setAreaLongitude] = useState("")
  const [areaErrors, setAreaErrors] = useState<Record<string, string>>({})
  const [assignArea, setAssignArea] = useState<PickupArea | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  const points: PickupPoint[] = pointsData || []
  const areas: PickupArea[] = areasData || []

  const grouped = useMemo(() => {
    const byArea = new Map<string, PickupPoint[]>()
    const ungrouped: PickupPoint[] = []
    for (const point of points) {
      if (point.areaId) {
        const list = byArea.get(point.areaId) || []
        list.push(point)
        byArea.set(point.areaId, list)
      } else {
        ungrouped.push(point)
      }
    }
    return { byArea, ungrouped }
  }, [points])

  const toggleArea = (key: string) => {
    setOpenAreas((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const availableForAssign = assignArea
    ? points.filter((point) => point.areaId !== assignArea.id)
    : []

  const selectedAreaLat = Number(areaLatitude)
  const selectedAreaLng = Number(areaLongitude)
  const hasAreaPin = Number.isFinite(selectedAreaLat) && Number.isFinite(selectedAreaLng)

  const areaFormMarkers: TransportMapMarker[] = useMemo(() => {
    const list: TransportMapMarker[] = points.map((point) => ({
      id: `existing-${point.id}`,
      lat: point.latitude,
      lng: point.longitude,
      title: point.area?.name ? `${point.name} · ${point.area.name}` : point.name,
      label: point.name.slice(0, 1).toUpperCase(),
      kind: "pickup" as const,
      fit: true,
    }))
    for (const area of areas) {
      if (editingArea && area.id === editingArea.id) continue
      if (!Number.isFinite(area.latitude) || !Number.isFinite(area.longitude)) continue
      list.push({
        id: `area-${area.id}`,
        lat: area.latitude,
        lng: area.longitude,
        title: `Area · ${area.name}`,
        label: "A",
        kind: "area",
        fit: true,
      })
    }
    if (hasAreaPin) {
      list.push({
        id: "selected",
        lat: selectedAreaLat,
        lng: selectedAreaLng,
        title: newAreaName.trim() || (editingArea ? editingArea.name : "New area"),
        label: "A",
        kind: "start",
        fit: true,
      })
    }
    return list
  }, [areas, editingArea, hasAreaPin, newAreaName, points, selectedAreaLat, selectedAreaLng])

  const openCreateArea = () => {
    setEditingArea(null)
    setNewAreaName("")
    setAreaLatitude("")
    setAreaLongitude("")
    setAreaErrors({})
    setNewAreaOpen(true)
  }

  const openEditArea = (area: PickupArea) => {
    setEditingArea(area)
    setNewAreaName(area.name)
    setAreaLatitude(String(area.latitude))
    setAreaLongitude(String(area.longitude))
    setAreaErrors({})
    setNewAreaOpen(true)
  }

  const applyAreaMapClick = (lat: number, lng: number) => {
    setAreaLatitude(lat.toFixed(6))
    setAreaLongitude(lng.toFixed(6))
    setAreaErrors((prev) => ({ ...prev, latitude: "", longitude: "" }))
  }

  const saveArea = async () => {
    const nextErrors: Record<string, string> = {}
    if (!newAreaName.trim()) nextErrors.name = "Area name is required"
    const lat = parseRequiredCoordinate(areaLatitude, "latitude")
    if ("error" in lat) nextErrors.latitude = lat.error
    const lng = parseRequiredCoordinate(areaLongitude, "longitude")
    if ("error" in lng) nextErrors.longitude = lng.error
    setAreaErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0 || "error" in lat || "error" in lng) return

    const payload = { name: newAreaName.trim(), latitude: lat.value, longitude: lng.value }
    if (editingArea) {
      await updateArea.mutateAsync({ id: editingArea.id, data: payload })
    } else {
      await createArea.mutateAsync(payload)
    }
    setNewAreaOpen(false)
    setEditingArea(null)
    setNewAreaName("")
    setAreaLatitude("")
    setAreaLongitude("")
  }

  const renderPointRow = (point: PickupPoint) => (
    <div key={point.id} className="flex items-center justify-between gap-3 border-b px-4 py-3 last:border-b-0">
      <div>
        <p className="font-medium">{point.name}</p>
        <p className="text-xs text-muted-foreground">
          {point.address || "—"} · {point.latitude.toFixed(4)}, {point.longitude.toFixed(4)}
          {point.isActive ? "" : " · Inactive"}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button variant="ghost" size="icon" onClick={() => { setSelected(point); setViewOpen(true) }}>
          <Eye className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" asChild>
          <Link href={`/transportation/pickup-points/${point.id}/edit`}>
            <Pencil className="h-4 w-4" />
          </Link>
        </Button>
        {canWrite && point.areaId ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => updatePoint.mutate({ id: point.id, data: { areaId: null } })}
          >
            Remove
          </Button>
        ) : null}
        {canWrite ? (
          <Button variant="ghost" size="icon" className="text-destructive" onClick={() => { setSelected(point); setDeleteOpen(true) }}>
            <Trash2 className="h-4 w-4" />
          </Button>
        ) : null}
      </div>
    </div>
  )

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Transportation", href: "/transportation" },
          { label: "Pickup Points" },
        ]}
      />
      <PageHeader
        title="Pickup Points"
        description="Group stops by area (Kondapur, Hitech City, …). Open an area to add pickup points."
      >
        <div className="flex gap-2">
          {canWrite ? (
            <Button variant="outline" onClick={openCreateArea}>
              <FolderPlus className="mr-2 h-4 w-4" />
              Add Area
            </Button>
          ) : null}
          {canWrite ? (
            <Link href="/transportation/pickup-points/create">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Pickup Point
              </Button>
            </Link>
          ) : null}
        </div>
      </PageHeader>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading pickup points…</p>
      ) : (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
          {areas.map((area) => {
            const open = openAreas[area.id] ?? false
            const areaPoints = grouped.byArea.get(area.id) || []
            return (
              <div key={area.id} className="overflow-hidden rounded-lg border">
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 bg-muted/40 px-4 py-3 text-left"
                  onClick={() => toggleArea(area.id)}
                >
                  <span className="flex items-center gap-2">
                    <ChevronDown className={cn("h-4 w-4 transition-transform", open ? "rotate-0" : "-rotate-90")} />
                    <MapPin className="h-4 w-4 text-primary" />
                    <span className="font-semibold">{area.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {areaPoints.length} stop(s)
                      {Number.isFinite(area.latitude) && Number.isFinite(area.longitude)
                        ? ` · ${area.latitude.toFixed(4)}, ${area.longitude.toFixed(4)}`
                        : ""}
                    </span>
                  </span>
                  {canWrite ? (
                    <span className="flex items-center gap-2" onClick={(event) => event.stopPropagation()}>
                      <Button size="icon" variant="ghost" onClick={() => openEditArea(area)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => { setAssignArea(area); setSelectedIds([]) }}>
                        Add pickup points
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => deleteArea.mutate(area.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </span>
                  ) : null}
                </button>
                {open ? (
                  <div>
                    {areaPoints.length === 0 ? (
                      <p className="px-4 py-6 text-sm text-muted-foreground">No pickup points in this area yet.</p>
                    ) : (
                      areaPoints.map(renderPointRow)
                    )}
                  </div>
                ) : null}
              </div>
            )
          })}

          <div className="overflow-hidden rounded-lg border">
            <button
              type="button"
              className="flex w-full items-center gap-2 bg-muted/40 px-4 py-3 text-left"
              onClick={() => toggleArea("ungrouped")}
            >
              <ChevronDown className={cn("h-4 w-4 transition-transform", openAreas.ungrouped ? "rotate-0" : "-rotate-90")} />
              <span className="font-semibold">Ungrouped</span>
              <span className="text-xs text-muted-foreground">{grouped.ungrouped.length} stop(s)</span>
            </button>
            {openAreas.ungrouped ? (
              <div>
                {grouped.ungrouped.length === 0 ? (
                  <p className="px-4 py-6 text-sm text-muted-foreground">Every pickup point is in an area.</p>
                ) : (
                  grouped.ungrouped.map(renderPointRow)
                )}
              </div>
            ) : null}
          </div>
        </motion.div>
      )}

      <ViewPickupPointDialog open={viewOpen} onOpenChange={setViewOpen} pickupPoint={selected} />
      <DeletePickupPointDialog open={deleteOpen} onOpenChange={setDeleteOpen} pickupPoint={selected} />

      <Dialog
        open={newAreaOpen}
        onOpenChange={(open) => {
          setNewAreaOpen(open)
          if (!open) {
            setEditingArea(null)
            setAreaErrors({})
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{editingArea ? "Edit area" : "Add area"}</DialogTitle>
            <DialogDescription>
              Click the map or search to set this area&apos;s location. Grey pins are existing pickup points; purple pins are other areas.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
            <div className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="areaName">Area name *</Label>
                <Input
                  id="areaName"
                  value={newAreaName}
                  maxLength={80}
                  onChange={(event) => setNewAreaName(event.target.value)}
                  placeholder="e.g. Shaikpet"
                />
                {areaErrors.name ? <p className="text-sm text-destructive">{areaErrors.name}</p> : null}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="areaLatitude">Latitude *</Label>
                  <Input
                    id="areaLatitude"
                    type="number"
                    step="any"
                    value={areaLatitude}
                    onChange={(event) => setAreaLatitude(event.target.value)}
                    placeholder="14.1120"
                  />
                  {areaErrors.latitude ? <p className="text-sm text-destructive">{areaErrors.latitude}</p> : null}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="areaLongitude">Longitude *</Label>
                  <Input
                    id="areaLongitude"
                    type="number"
                    step="any"
                    value={areaLongitude}
                    onChange={(event) => setAreaLongitude(event.target.value)}
                    placeholder="78.1590"
                  />
                  {areaErrors.longitude ? <p className="text-sm text-destructive">{areaErrors.longitude}</p> : null}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Filled when you click the map. You can still type them if needed.</p>
            </div>
            <TransportMap
              key={editingArea ? `edit-${editingArea.id}` : "new-area"}
              className="min-h-[360px]"
              markers={areaFormMarkers}
              showSearch
              onSearchSelect={(place) => {
                applyAreaMapClick(place.lat, place.lng)
                if (!newAreaName.trim() && place.name) setNewAreaName(place.name)
              }}
              onMapClick={({ lat, lng }) => applyAreaMapClick(lat, lng)}
              onMarkerClick={(marker) => {
                if (marker.id === "selected") return
                if (marker.kind === "pickup") {
                  applyAreaMapClick(marker.lat, marker.lng)
                }
                toast.message(marker.title || "Existing location")
              }}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setNewAreaOpen(false)}>Cancel</Button>
            <Button
              disabled={!newAreaName.trim() || !hasAreaPin || createArea.isPending || updateArea.isPending}
              onClick={() => void saveArea()}
            >
              {editingArea ? "Save area" : "Create area"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(assignArea)} onOpenChange={(open) => { if (!open) setAssignArea(null) }}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>Add pickup points to {assignArea?.name}</DialogTitle>
            <DialogDescription>Select stops to move into this area.</DialogDescription>
          </DialogHeader>
          <div className="max-h-72 space-y-2 overflow-y-auto rounded-md border p-2">
            {availableForAssign.length === 0 ? (
              <p className="px-2 py-4 text-sm text-muted-foreground">No other pickup points to add.</p>
            ) : (
              availableForAssign.map((point) => (
                <label key={point.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent">
                  <Checkbox
                    checked={selectedIds.includes(point.id)}
                    onCheckedChange={(checked) => {
                      setSelectedIds((prev) =>
                        checked === true ? [...prev, point.id] : prev.filter((id) => id !== point.id),
                      )
                    }}
                  />
                  <span>
                    {point.name}
                    {point.area?.name ? (
                      <span className="ml-2 text-xs text-muted-foreground">now in {point.area.name}</span>
                    ) : null}
                  </span>
                </label>
              ))
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAssignArea(null)}>Cancel</Button>
            <Button
              disabled={!assignArea || selectedIds.length === 0 || assignToArea.isPending}
              onClick={async () => {
                if (!assignArea) return
                await assignToArea.mutateAsync({ id: assignArea.id, pickupPointIds: selectedIds })
                setAssignArea(null)
                setOpenAreas((prev) => ({ ...prev, [assignArea.id]: true }))
              }}
            >
              Add selected
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
