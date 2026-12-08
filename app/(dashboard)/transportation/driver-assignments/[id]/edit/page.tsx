"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { useDriverAssignment, useTransportDrivers, useUpdateDriverAssignment, useVehicles } from "@/hooks/use-transportation"
import { ENTITY_STATUSES } from "@/lib/transport/form-options"
import { Loader2, ArrowLeft, Save, UserCheck } from "lucide-react"
import { toast } from "@/components/ui/sonner"

export default function EditDriverAssignmentPage() {
  const router = useRouter()
  const params = useParams()
  const id = String(params.id || "")
  const { data: assignment, isLoading } = useDriverAssignment(id)
  const updateAssignment = useUpdateDriverAssignment()
  const { data: vehiclesData } = useVehicles()
  const { data: teachersData } = useTransportDrivers()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    vehicleId: "",
    driverId: "",
    isPrimaryDriver: true,
    status: "active",
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [ready, setReady] = useState(false)

  const vehicles = vehiclesData || []
  const teachers = teachersData || []

  useEffect(() => {
    if (!assignment) return
    const status = String(assignment.status || "active").toLowerCase()
    const allowed = ENTITY_STATUSES.some((s) => s.value === status) ? status : "active"
    setFormData({
      vehicleId: assignment.vehicleId || "",
      driverId: assignment.driverId || "",
      isPrimaryDriver: assignment.isPrimaryDriver !== false,
      status: allowed,
    })
    setReady(true)
  }, [assignment])

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.vehicleId) newErrors.vehicleId = "Vehicle is required"
    if (!formData.driverId) newErrors.driverId = "Driver is required"
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const onSubmit = async () => {
    if (!validate()) return
    setIsSubmitting(true)
    try {
      await updateAssignment.mutateAsync({
        id,
        data: {
          vehicleId: formData.vehicleId,
          driverId: formData.driverId,
          isPrimaryDriver: formData.isPrimaryDriver,
          status: formData.status,
        },
      })
      toast.success("Driver assignment updated successfully")
      router.push("/transportation/vehicles?tab=drivers")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update driver assignment")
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

  if (!assignment) {
    return (
      <div className="space-y-6">
        <PageHeader title="Driver assignment not found" />
        <Button variant="outline" onClick={() => router.push("/transportation/vehicles?tab=drivers")}>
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
          { label: "Driver Assignments", href: "/transportation/vehicles?tab=drivers" },
          { label: "Edit" },
        ]}
      />
      <PageHeader title="Edit Driver Assignment" description="Update this driver-to-vehicle assignment.">
        <Button variant="outline" onClick={() => router.push("/transportation/vehicles?tab=drivers")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
      </PageHeader>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <div className="space-y-6 max-w-2xl">
          <Card>
            <CardHeader className="py-4 px-6">
              <div className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-primary" />
                <span className="font-semibold">Assignment Details</span>
              </div>
            </CardHeader>
            <CardContent className="px-6 pb-6 pt-0 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="vehicleId">Vehicle *</Label>
                <Select
                  value={formData.vehicleId}
                  onValueChange={(value) => setFormData({ ...formData, vehicleId: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select vehicle" />
                  </SelectTrigger>
                  <SelectContent>
                    {vehicles.map((v: { id: string; name: string; registrationNumber?: string | null }) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.name} {v.registrationNumber ? `(${v.registrationNumber})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.vehicleId && <p className="text-sm text-destructive">{errors.vehicleId}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="driverId">Driver *</Label>
                <Select
                  value={formData.driverId}
                  onValueChange={(value) => setFormData({ ...formData, driverId: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select driver" />
                  </SelectTrigger>
                  <SelectContent>
                    {teachers.map((t: { id: string; fullName: string; employeeCode?: string | null }) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.fullName} {t.employeeCode ? `(${t.employeeCode})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.driverId && <p className="text-sm text-destructive">{errors.driverId}</p>}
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

              <div className="flex items-center gap-2">
                <Checkbox
                  id="isPrimaryDriver"
                  checked={formData.isPrimaryDriver}
                  onCheckedChange={(checked) => setFormData({ ...formData, isPrimaryDriver: checked === true })}
                />
                <Label htmlFor="isPrimaryDriver">Primary Driver</Label>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => router.push("/transportation/vehicles?tab=drivers")}>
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
