"use client"

import { Suspense, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import {
  useCreateTransportAssignment,
  usePickupPoints,
  useRoute,
  useVehicles,
  useVehicleCategories,
  useVehicleAvailability,
  useTransportFeePreview,
} from "@/hooks/use-transportation"
import { useEnrollments } from "@/hooks/use-enrollments"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { Loader2, ArrowLeft, Save, Bus } from "lucide-react"
import { toast } from "@/components/ui/sonner"
import { TransportFeeQuoteCard } from "@/components/transportation/transport-fee-quote"

function CreateTransportAssignmentForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const createAssignment = useCreateTransportAssignment()
  const [selectedCourseId, setSelectedCourseId] = useState(searchParams.get("courseId") || "")
  const [selectedGradeId, setSelectedGradeId] = useState(searchParams.get("gradeId") || "")
  const [selectedSectionId, setSelectedSectionId] = useState(searchParams.get("sectionId") || "")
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
    enrollmentId: searchParams.get("enrollmentId") || "",
    pickupPointId: "",
    vehicleId: "",
    categoryId: "",
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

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

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.enrollmentId) newErrors.enrollmentId = "Student is required"
    if (!formData.pickupPointId) newErrors.pickupPointId = "Pickup point is required"
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const onSubmit = async () => {
    if (!validate()) return

    if (formData.vehicleId && availability?.data?.isFull) {
      toast.error("Selected vehicle is fully booked. Please choose another vehicle or leave it for auto-assign.")
      return
    }

    setIsSubmitting(true)
    try {
      const created = await createAssignment.mutateAsync({
        enrollmentId: formData.enrollmentId,
        pickupPointId: formData.pickupPointId,
        vehicleId: formData.vehicleId || null,
        categoryId: formData.categoryId || selectedVehicle?.categoryId || null,
        isActive: true,
        applyTransportFee: feePreview?.amount != null,
      })
      if (created.data?.transportFee?.applyError) {
        toast.error(created.data.transportFee.applyError)
      } else if (created.data?.transportFee?.applied && created.data.transportFee.newAmount != null) {
        toast.success(`Transportation fee set to ₹${Number(created.data.transportFee.newAmount).toLocaleString("en-IN")}`)
      }
      router.push("/transportation/assignments")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to create transport assignment")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Transportation", href: "/transportation" },
          { label: "Assignments", href: "/transportation/assignments" },
          { label: "Create" },
        ]}
      />
      <PageHeader
        title="Create Transport Assignment"
        description="Only students who opted into school transport are listed. Vehicle can stay unassigned."
      >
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
                    {enrollments.length === 0 ? (
                      <div className="px-2 py-3 text-sm text-muted-foreground">
                        No students in this section have opted into school transport.
                      </div>
                    ) : (
                      enrollments.map((e: any) => (
                        <SelectItem key={e.id} value={e.id}>
                          {e.student?.firstName} {e.student?.lastName}
                          {e.rollNumber ? ` · Roll ${e.rollNumber}` : ""}
                        </SelectItem>
                      ))
                    )}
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
                  {availability?.data && (
                    <p className={`text-xs ${availability.data.isFull ? "text-destructive" : "text-green-600"}`}>
                      {availability.data.isFull
                        ? "This vehicle is fully booked"
                        : `${availability.data.availableSeats} seat(s) available`}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <TransportFeeQuoteCard preview={feePreview} isLoading={feePreviewLoading} />

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => router.push("/transportation/assignments")}>
              Cancel
            </Button>
            <Button onClick={onSubmit} disabled={isSubmitting}>
              {isSubmitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              Save Assignment
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  )
}

export default function CreateTransportAssignmentPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      }
    >
      <CreateTransportAssignmentForm />
    </Suspense>
  )
}
