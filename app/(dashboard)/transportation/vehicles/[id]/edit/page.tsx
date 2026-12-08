"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { useUpdateVehicle, useVehicle, useVehicleCategories } from "@/hooks/use-transportation"
import { ENTITY_STATUSES } from "@/lib/transport/form-options"
import { VehicleDutyHint } from "@/components/transportation/vehicles/vehicle-duty-hint"
import { Loader2, ArrowLeft, Save, Truck, Clock } from "lucide-react"
import Link from "next/link"
import { toast } from "@/components/ui/sonner"
import { isValidVehicleReg } from "@/lib/form-validation"

export default function EditVehiclePage() {
  const router = useRouter()
  const params = useParams()
  const id = String(params.id || "")
  const { data: vehicle, isLoading } = useVehicle(id)
  const { data: categoriesData } = useVehicleCategories()
  const updateVehicle = useUpdateVehicle()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    categoryId: "",
    name: "",
    registrationNumber: "",
    capacity: 1,
    description: "",
    status: "active",
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [ready, setReady] = useState(false)

  const categories = categoriesData || []

  useEffect(() => {
    if (!vehicle) return
    const status = String(vehicle.status || "active").toLowerCase()
    const allowed = ENTITY_STATUSES.some((s) => s.value === status) ? status : "active"
    setFormData({
      categoryId: vehicle.categoryId || "",
      name: vehicle.name || "",
      registrationNumber: vehicle.registrationNumber || "",
      capacity: vehicle.capacity || 1,
      description: vehicle.description || "",
      status: allowed,
    })
    setReady(true)
  }, [vehicle])

  const handleCategoryChange = (value: string) => {
    const cat = categories.find((c: { id: string; occupancy?: number }) => c.id === value)
    setFormData({
      ...formData,
      categoryId: value,
      capacity: cat?.occupancy || formData.capacity,
    })
  }

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.categoryId) newErrors.categoryId = "Category is required"
    if (!formData.name.trim()) newErrors.name = "Name is required"
    else if (formData.name.trim().length > 80) newErrors.name = "Name must be 80 characters or fewer"
    if (formData.registrationNumber.trim() && !isValidVehicleReg(formData.registrationNumber)) {
      newErrors.registrationNumber = "Enter a valid registration number (e.g. KA04MZ5255)"
    }
    if (!formData.capacity || formData.capacity < 1) newErrors.capacity = "Capacity must be at least 1"
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const onSubmit = async () => {
    if (!validate()) return
    setIsSubmitting(true)
    try {
      await updateVehicle.mutateAsync({
        id,
        data: {
          categoryId: formData.categoryId,
          name: formData.name,
          registrationNumber: formData.registrationNumber || null,
          capacity: formData.capacity,
          description: formData.description || null,
          status: formData.status,
        },
      })
      toast.success("Vehicle updated successfully")
      router.push("/transportation/vehicles")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update vehicle")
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

  if (!vehicle) {
    return (
      <div className="space-y-6">
        <PageHeader title="Vehicle not found" />
        <Button variant="outline" onClick={() => router.push("/transportation/vehicles")}>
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
          { label: "Vehicles", href: "/transportation/vehicles" },
          { label: "Edit" },
        ]}
      />
      <PageHeader
        title="Edit Vehicle"
        description="School name is the duty. The plate can be shared with another name for a later route."
      >
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href={`/transportation/vehicles/${id}/delay`}>
              <Clock className="mr-2 h-4 w-4" />
              Report delay
            </Link>
          </Button>
          <Button variant="outline" onClick={() => router.push("/transportation/vehicles")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </div>
      </PageHeader>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <div className="space-y-6 max-w-2xl">
          <Card>
            <CardHeader className="py-4 px-6">
              <div className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-primary" />
                <span className="font-semibold">Vehicle Details</span>
              </div>
            </CardHeader>
            <CardContent className="px-6 pb-6 pt-0 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Vehicle Name *</Label>
                  <Input
                    id="name"
                    placeholder="e.g. Bus 1, Bus 1A"
                    maxLength={80}
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                  {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="categoryId">Category *</Label>
                  <Select value={formData.categoryId} onValueChange={handleCategoryChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat: { id: string; name: string; type: string; occupancy: number }) => (
                        <SelectItem key={cat.id} value={cat.id}>
                          {cat.name} ({cat.type} - {cat.occupancy} seats)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.categoryId && <p className="text-sm text-destructive">{errors.categoryId}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="registrationNumber">Registration Number</Label>
                  <Input
                    id="registrationNumber"
                    placeholder="e.g. KA04MZ5255"
                    value={formData.registrationNumber}
                    onChange={(e) => setFormData({ ...formData, registrationNumber: e.target.value })}
                  />
                  {errors.registrationNumber && <p className="text-sm text-destructive">{errors.registrationNumber}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="capacity">Capacity (seats) *</Label>
                  <Input
                    id="capacity"
                    type="number"
                    min={1}
                    placeholder="e.g. 40"
                    value={formData.capacity}
                    onChange={(e) => setFormData({ ...formData, capacity: parseInt(e.target.value) || 0 })}
                  />
                  {errors.capacity && <p className="text-sm text-destructive">{errors.capacity}</p>}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {ENTITY_STATUSES.map((status) => (
                      <SelectItem key={status.value} value={status.value}>
                        {status.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <VehicleDutyHint />

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Additional notes about this vehicle..."
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => router.push("/transportation/vehicles")}>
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
