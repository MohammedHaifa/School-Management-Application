"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { useUpdateVehicleCategory, useVehicleCategory } from "@/hooks/use-transportation"
import { VEHICLE_CATEGORY_TYPES } from "@/lib/transport/form-options"
import { Loader2, ArrowLeft, Save, Car } from "lucide-react"
import { toast } from "@/components/ui/sonner"

function amenitiesToInput(value: unknown): string {
  if (Array.isArray(value)) return value.join(", ")
  if (typeof value === "string") return value
  return ""
}

export default function EditVehicleCategoryPage() {
  const router = useRouter()
  const params = useParams()
  const id = String(params.id || "")
  const { data: category, isLoading } = useVehicleCategory(id)
  const updateCategory = useUpdateVehicleCategory()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    type: "",
    occupancy: 1,
    amenities: "",
    description: "",
    isActive: true,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!category) return
    setFormData({
      name: category.name || "",
      type: VEHICLE_CATEGORY_TYPES.some((t) => t.value === String(category.type || "").toLowerCase())
        ? String(category.type).toLowerCase()
        : "",
      occupancy: category.occupancy || 1,
      amenities: amenitiesToInput(category.amenities),
      description: category.description || "",
      isActive: category.isActive !== false,
    })
    setReady(true)
  }, [category])

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.name.trim()) newErrors.name = "Name is required"
    if (!formData.type) newErrors.type = "Type is required"
    if (!formData.occupancy || formData.occupancy < 1) newErrors.occupancy = "Occupancy must be at least 1"
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const onSubmit = async () => {
    if (!validate()) return
    setIsSubmitting(true)
    try {
      await updateCategory.mutateAsync({
        id,
        data: {
          name: formData.name,
          type: formData.type,
          occupancy: formData.occupancy,
          amenities: formData.amenities || null,
          description: formData.description || null,
          isActive: formData.isActive,
        },
      })
      toast.success("Vehicle category updated successfully")
      router.push("/transportation/vehicle-categories")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update vehicle category")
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

  if (!category) {
    return (
      <div className="space-y-6">
        <PageHeader title="Vehicle category not found" />
        <Button variant="outline" onClick={() => router.push("/transportation/vehicle-categories")}>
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
          { label: "Vehicle Categories", href: "/transportation/vehicle-categories" },
          { label: "Edit" },
        ]}
      />
      <PageHeader title="Edit Vehicle Category" description="Update this vehicle category.">
        <Button variant="outline" onClick={() => router.push("/transportation/vehicle-categories")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
      </PageHeader>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <div className="space-y-6 max-w-2xl">
          <Card>
            <CardHeader className="py-4 px-6">
              <div className="flex items-center gap-2">
                <Car className="h-5 w-5 text-primary" />
                <span className="font-semibold">Category Details</span>
              </div>
            </CardHeader>
            <CardContent className="px-6 pb-6 pt-0 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Category Name *</Label>
                  <Input
                    id="name"
                    placeholder="e.g. Deluxe Bus, AC Van"
                    maxLength={80}
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                  {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="type">Vehicle Type *</Label>
                  <Select
                    value={formData.type}
                    onValueChange={(value) => setFormData({ ...formData, type: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {VEHICLE_CATEGORY_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.type && <p className="text-sm text-destructive">{errors.type}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="occupancy">Occupancy (seats) *</Label>
                  <Input
                    id="occupancy"
                    type="number"
                    min={1}
                    placeholder="e.g. 40"
                    value={formData.occupancy}
                    onChange={(e) => setFormData({ ...formData, occupancy: parseInt(e.target.value) || 0 })}
                  />
                  {errors.occupancy && <p className="text-sm text-destructive">{errors.occupancy}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="amenities">Amenities</Label>
                  <Input
                    id="amenities"
                    placeholder="e.g. AC, WiFi, Pushback Seats"
                    value={formData.amenities}
                    onChange={(e) => setFormData({ ...formData, amenities: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Describe this vehicle category..."
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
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
            <Button type="button" variant="outline" onClick={() => router.push("/transportation/vehicle-categories")}>
              Cancel
            </Button>
            <Button onClick={onSubmit} disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save Changes
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
