"use client"

import { useEffect, useMemo, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { TransportMap, type TransportMapMarker } from "@/components/transportation/maps/transport-map"
import { usePickupAreas, usePickupPoint, usePickupPoints, useUpdatePickupPoint } from "@/hooks/use-transportation"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { parseRequiredCoordinate } from "@/lib/transport/form-options"
import { Loader2, ArrowLeft, Save, MapPin } from "lucide-react"
import { toast } from "@/components/ui/sonner"

export default function EditPickupPointPage() {
  const router = useRouter()
  const params = useParams()
  const id = String(params.id || "")
  const { data: point, isLoading } = usePickupPoint(id)
  const { data: areas = [] } = usePickupAreas()
  const { data: existingPoints = [] } = usePickupPoints()
  const updatePickupPoint = useUpdatePickupPoint()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    address: "",
    latitude: "",
    longitude: "",
    isActive: true,
    areaId: "",
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!point) return
    setFormData({
      name: point.name || "",
      address: point.address || "",
      latitude: point.latitude == null ? "" : String(point.latitude),
      longitude: point.longitude == null ? "" : String(point.longitude),
      isActive: point.isActive !== false,
      areaId: point.areaId || "",
    })
    setReady(true)
  }, [point])

  const selectedLat = Number(formData.latitude)
  const selectedLng = Number(formData.longitude)
  const hasPin = Number.isFinite(selectedLat) && Number.isFinite(selectedLng)

  const markers: TransportMapMarker[] = useMemo(() => {
    const list: TransportMapMarker[] = existingPoints
      .filter((item) => item.id !== id)
      .map((item) => ({
        id: `existing-${item.id}`,
        lat: item.latitude,
        lng: item.longitude,
        title: item.area?.name ? `${item.name} · ${item.area.name}` : item.name,
        label: item.name.slice(0, 1).toUpperCase(),
        kind: "pickup" as const,
        fit: true,
      }))
    for (const area of areas) {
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
    if (hasPin) {
      list.push({
        id: "selected",
        lat: selectedLat,
        lng: selectedLng,
        title: formData.name || "This pickup",
        label: "P",
        kind: "start",
        fit: true,
      })
    }
    return list
  }, [areas, existingPoints, formData.name, hasPin, id, selectedLat, selectedLng])

  const applyMapClick = (lat: number, lng: number) => {
    setFormData((prev) => ({
      ...prev,
      latitude: lat.toFixed(6),
      longitude: lng.toFixed(6),
    }))
    setErrors((prev) => ({ ...prev, latitude: "", longitude: "" }))
  }

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.name.trim()) newErrors.name = "Name is required"
    const lat = parseRequiredCoordinate(formData.latitude, "latitude")
    if ("error" in lat) newErrors.latitude = lat.error
    const lng = parseRequiredCoordinate(formData.longitude, "longitude")
    if ("error" in lng) newErrors.longitude = lng.error
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const onSubmit = async () => {
    const lat = parseRequiredCoordinate(formData.latitude, "latitude")
    const lng = parseRequiredCoordinate(formData.longitude, "longitude")
    if (!validate() || "error" in lat || "error" in lng) return
    setIsSubmitting(true)
    try {
      await updatePickupPoint.mutateAsync({
        id,
        data: {
          name: formData.name,
          address: formData.address || null,
          latitude: lat.value,
          longitude: lng.value,
          isActive: formData.isActive,
          areaId: formData.areaId || null,
        },
      })
      toast.success("Pickup point updated successfully")
      router.push("/transportation/pickup-points")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update pickup point")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading || !ready) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!point) {
    return (
      <div className="space-y-6">
        <PageHeader title="Pickup point not found" />
        <Button variant="outline" onClick={() => router.push("/transportation/pickup-points")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Transportation", href: "/transportation" },
          { label: "Pickup Points", href: "/transportation/pickup-points" },
          { label: "Edit" },
        ]}
      />
      <PageHeader title="Edit Pickup Point" description="Click the map to move this pin. Grey markers are other pickup points.">
        <Button variant="outline" onClick={() => router.push("/transportation/pickup-points")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
      </PageHeader>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <div className="space-y-6">
          <Card>
            <CardHeader className="py-4 px-6">
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-primary" />
                <span className="font-semibold">Pickup Point Details</span>
              </div>
            </CardHeader>
            <CardContent className="px-6 pb-6 pt-0 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Pickup Point Name *</Label>
                <Input
                  id="name"
                  placeholder="e.g. Main Gate, Bus Stop A"
                  maxLength={80}
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
                {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="address">Address</Label>
                <Textarea
                  id="address"
                  placeholder="Full address of the pickup point..."
                  rows={2}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="latitude">Latitude *</Label>
                  <Input
                    id="latitude"
                    type="number"
                    step="any"
                    placeholder="e.g. 12.9716"
                    value={formData.latitude}
                    onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                  />
                  {errors.latitude && <p className="text-sm text-destructive">{errors.latitude}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="longitude">Longitude *</Label>
                  <Input
                    id="longitude"
                    type="number"
                    step="any"
                    placeholder="e.g. 77.5946"
                    value={formData.longitude}
                    onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                  />
                  {errors.longitude && <p className="text-sm text-destructive">{errors.longitude}</p>}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Click the map to move this pin. Grey markers are other stops.</p>

              <div className="space-y-2">
                <Label>Area</Label>
                <Select
                  value={formData.areaId || "__none"}
                  onValueChange={(value) => setFormData({ ...formData, areaId: value === "__none" ? "" : value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="No area" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">No area</SelectItem>
                    {areas.map((area) => (
                      <SelectItem key={area.id} value={area.id}>
                        {area.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2">
                <Checkbox
                  id="isActive"
                  checked={formData.isActive}
                  onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked === true })}
                />
                <Label htmlFor="isActive">Active</Label>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => router.push("/transportation/pickup-points")}>
              Cancel
            </Button>
            <Button onClick={onSubmit} disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save Changes
            </Button>
          </div>
          </div>

          <TransportMap
            className="min-h-[480px] lg:sticky lg:top-24"
            markers={markers}
            showSearch
            onSearchSelect={(place) => applyMapClick(place.lat, place.lng)}
            onMapClick={({ lat, lng }) => applyMapClick(lat, lng)}
            onMarkerClick={(marker) => {
              if (marker.id === "selected") return
              toast.message(marker.title || "Existing pickup point")
            }}
          />
        </div>
      </motion.div>
    </div>
  )
}
