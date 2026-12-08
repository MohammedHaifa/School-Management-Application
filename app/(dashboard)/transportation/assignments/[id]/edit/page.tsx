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
import {
  usePickupPoints,
  useRoute,
  useTransportAssignment,
  useUpdateTransportAssignment,
  useVehicleAvailability,
  useVehicleCategories,
  useVehicles,
  useTransportFeePreview,
} from "@/hooks/use-transportation"
import { useEnrollments } from "@/hooks/use-enrollments"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { Loader2, ArrowLeft, Save, Bus } from "lucide-react"
import { toast } from "@/components/ui/sonner"
import { TransportFeeConfirmDialog, TransportFeeQuoteCard } from "@/components/transportation/transport-fee-quote"

export default function EditTransportAssignmentPage() {
  const router = useRouter()
  const params = useParams()
  const id = String(params.id || "")
  const { data: assignment, isLoading } = useTransportAssignment(id)
  const updateAssignment = useUpdateTransportAssignment()
  const [selectedCourseId, setSelectedCourseId] = useState("")
  const [selectedGradeId, setSelectedGradeId] = useState("")
  const [selectedSectionId, setSelectedSectionId] = useState("")
  const { data: enrollmentsData } = useEnrollments(
    selectedSectionId
      ? { sectionId: selectedSectionId, status: "active", schoolTransportOptedIn: "true" }
      : undefined,
    { enabled: !!selectedSectionId },
  )
  const { data: pickupPointsData } = usePickupPoints()
  const { data: vehiclesData } = useVehicles()
  const { data: categoriesData } = useVehicleCategories()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    enrollmentId: "",
    pickupPointId: "",
    vehicleId: "",
    categoryId: "",
    isActive: true,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [ready, setReady] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const enrollments = Array.isArray(enrollmentsData) ? enrollmentsData : []
  const pickupPoints = pickupPointsData || []
  const vehicles = vehiclesData || []
  const categories = categoriesData || []
  const routesEnabled = process.env.NEXT_PUBLIC_TRANSPORT_ROUTES_ENABLED === "true"
  const selectedPickup = pickupPoints.find((p: { id: string }) => p.id === formData.pickupPointId)
  const pickupRouteId = selectedPickup?.route?.id || ""
  const { data: pickupRoute } = useRoute(routesEnabled ? pickupRouteId : "")
  const vehiclesForSelect = routesEnabled
    ? (pickupRoute?.vehicles || [])
        .map((row) => row.vehicle)
        .filter((vehicle): vehicle is NonNullable<typeof vehicle> => Boolean(vehicle))
    : vehicles

  const { data: availability } = useVehicleAvailability(formData.vehicleId)
  const selectedVehicle = vehicles.find((v: { id: string }) => v.id === formData.vehicleId)
  const pricingCategoryId = selectedVehicle?.categoryId || formData.categoryId || ""
  const { data: feePreview, isFetching: feePreviewLoading } = useTransportFeePreview({
    pickupPointId: formData.pickupPointId,
    vehicleId: formData.vehicleId || undefined,
    categoryId: pricingCategoryId || undefined,
    enrollmentId: formData.enrollmentId || undefined,
  })

  useEffect(() => {
    if (!assignment) return
    setFormData({
      enrollmentId: assignment.enrollmentId || "",
      pickupPointId: assignment.pickupPointId || "",
      vehicleId: assignment.vehicleId || "",
      categoryId: assignment.categoryId || "",
      isActive: assignment.isActive !== false,
    })
    setSelectedCourseId(assignment.enrollment?.grade?.courseId || "")
    setSelectedGradeId(assignment.enrollment?.grade?.id || "")
    setSelectedSectionId(assignment.enrollment?.section?.id || "")
    setReady(true)
  }, [assignment])

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.enrollmentId) newErrors.enrollmentId = "Student is required"
    if (!formData.pickupPointId) newErrors.pickupPointId = "Pickup point is required"
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const saveAssignment = async (applyTransportFee: boolean) => {
    setIsSubmitting(true)
    try {
      const updated = await updateAssignment.mutateAsync({
        id,
        data: {
          enrollmentId: formData.enrollmentId,
          pickupPointId: formData.pickupPointId,
          vehicleId: formData.vehicleId || null,
          categoryId: formData.categoryId || selectedVehicle?.categoryId || null,
          isActive: formData.isActive,
          applyTransportFee,
        },
      })
      if (updated.data?.transportFee?.applyError) {
        toast.error(updated.data.transportFee.applyError)
      } else if (updated.data?.transportFee?.applied && updated.data.transportFee.newAmount != null) {
        toast.success(`Transportation fee updated to ₹${Number(updated.data.transportFee.newAmount).toLocaleString("en-IN")}`)
      }
      router.push("/transportation/assignments")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update transport assignment")
    } finally {
      setIsSubmitting(false)
      setConfirmOpen(false)
    }
  }

  const onSubmit = async () => {
    if (!validate()) return

    const switchingVehicle = formData.vehicleId && formData.vehicleId !== assignment?.vehicleId
    if (switchingVehicle && availability?.data?.isFull) {
      toast.error("Selected vehicle is fully booked. Please choose another vehicle.")
      return
    }

    if (feePreview?.willChange && feePreview.amount != null) {
      setConfirmOpen(true)
      return
    }

    await saveAssignment(false)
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
        <PageHeader title="Transport assignment not found" />
        <Button variant="outline" onClick={() => router.push("/transportation/assignments")}>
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
          { label: "Assignments", href: "/transportation/assignments" },
          { label: "Edit" },
        ]}
      />
      <PageHeader title="Edit Transport Assignment" description="Update this student transport assignment.">
        <Button variant="outline" onClick={() => router.push("/transportation/assignments")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
      </PageHeader>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <div className="space-y-6 max-w-2xl">
          <Card>
            <CardHeader className="py-4 px-6">
              <div className="flex items-center gap-2">
                <Bus className="h-5 w-5 text-primary" />
                <span className="font-semibold">Assignment Details</span>
              </div>
            </CardHeader>
            <CardContent className="px-6 pb-6 pt-0 space-y-4">
              <div className="space-y-3">
                <Label>Class *</Label>
                <HierarchicalFilter
                  filters={["courses", "grades", "sections"]}
                  persistFilters={false}
                  autoSelectFirst={false}
                  values={{
                    courseId: selectedCourseId || undefined,
                    gradeId: selectedGradeId || undefined,
                    sectionId: selectedSectionId || undefined,
                  }}
                  onChange={({ courseId, gradeId, sectionId }) => {
                    setSelectedCourseId(courseId || "")
                    setSelectedGradeId(gradeId || "")
                    if ((sectionId || "") !== selectedSectionId) {
                      setFormData((prev) => ({ ...prev, enrollmentId: "" }))
                    }
                    setSelectedSectionId(sectionId || "")
                  }}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="enrollmentId">Student *</Label>
                <Select
                  value={formData.enrollmentId}
                  onValueChange={(value) => setFormData({ ...formData, enrollmentId: value })}
                  disabled={!selectedSectionId}
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={selectedSectionId ? "Select student" : "Select a section first"}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {(() => {
                      const rows = [...enrollments]
                      const current = assignment.enrollment
                      if (
                        current &&
                        formData.enrollmentId === assignment.enrollmentId &&
                        !rows.some((row: { id: string }) => row.id === assignment.enrollmentId)
                      ) {
                        rows.unshift({
                          id: assignment.enrollmentId,
                          rollNumber: "",
                          student: current.student,
                        })
                      }
                      return rows.map((e: any) => (
                        <SelectItem key={e.id} value={e.id}>
                          {e.student?.firstName} {e.student?.lastName}
                          {e.rollNumber ? ` · Roll ${e.rollNumber}` : ""}
                        </SelectItem>
                      ))
                    })()}
                  </SelectContent>
                </Select>
                {errors.enrollmentId && <p className="text-sm text-destructive">{errors.enrollmentId}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="pickupPointId">Pickup Point *</Label>
                <Select
                  value={formData.pickupPointId}
                  onValueChange={(value) =>
                    setFormData((prev) => ({
                      ...prev,
                      pickupPointId: value,
                      ...(routesEnabled ? { vehicleId: "" } : {}),
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select pickup point" />
                  </SelectTrigger>
                  <SelectContent>
                    {pickupPoints.map((p: any) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                        {p.area?.name ? ` · ${p.area.name}` : " · no area"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.pickupPointId && <p className="text-sm text-destructive">{errors.pickupPointId}</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="categoryId">Vehicle Category (Optional)</Label>
                  <Select
                    value={formData.categoryId || "__none"}
                    onValueChange={(value) => setFormData({ ...formData, categoryId: value === "__none" ? "" : value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">No category</SelectItem>
                      {categories.map((c: any) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name} ({c.type})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="vehicleId">Vehicle (Optional)</Label>
                  <Select
                    value={formData.vehicleId || "__none"}
                    onValueChange={(value) => setFormData({ ...formData, vehicleId: value === "__none" ? "" : value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select vehicle" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">Not assigned</SelectItem>
                      {vehiclesForSelect.map((v: any) => (
                        <SelectItem key={v.id} value={v.id}>
                          {v.name} {v.registrationNumber ? `(${v.registrationNumber})` : ""} - Cap: {v.capacity}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {routesEnabled && formData.pickupPointId && !selectedPickup?.route && (
                    <p className="text-xs text-muted-foreground">No route for this pickup</p>
                  )}
                  {formData.vehicleId && availability?.data && formData.vehicleId !== assignment.vehicleId && (
                    <p className={`text-xs ${availability.data.isFull ? "text-destructive" : "text-green-600"}`}>
                      {availability.data.isFull
                        ? "This vehicle is fully booked"
                        : `${availability.data.availableSeats} seat(s) available`}
                    </p>
                  )}
                </div>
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

          <TransportFeeQuoteCard preview={feePreview} isLoading={feePreviewLoading} />

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => router.push("/transportation/assignments")}>
              Cancel
            </Button>
            <Button onClick={onSubmit} disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save Changes
            </Button>
          </div>
        </div>
      </motion.div>

      <TransportFeeConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        preview={feePreview}
        pending={isSubmitting}
        onKeep={() => void saveAssignment(false)}
        onApply={() => void saveAssignment(true)}
      />
    </div>
  )
}
