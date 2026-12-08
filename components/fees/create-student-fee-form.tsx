"use client"

import { useState, useMemo, useEffect, useCallback, type ChangeEvent } from "react"
import { useForm, useFieldArray } from "react-hook-form"
import { useRouter } from "next/navigation"
import { Loader2, UserCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useCreateStudentFee, useFeeHeads, useSectionFees } from "@/hooks/use-fees"
import { useEnrollments } from "@/hooks/use-enrollments"
import { useCourses } from "@/hooks/use-courses"
import { useGrades } from "@/hooks/use-grades"
import { useSections } from "@/hooks/use-sections"
import type { CreateStudentFeeRequest } from "@/lib/api/fees"
import type { Course } from "@/lib/api/courses"
import type { Grade } from "@/lib/api/grades"
import type { Section } from "@/lib/api/sections"
import type { Enrollment } from "@/lib/api/enrollments"
import { findTransportFeeHead, withTransportFeeHead } from "@/lib/fees/transport-head"
import { findHostelFeeHead, withHostelFeeHead } from "@/lib/fees/hostel-head"
import { useTransportFeePreview } from "@/hooks/use-transportation"
import { useHostelFeePreview } from "@/hooks/use-hostel"

export type StudentFeePreset = {
  enrollmentId: string
  sectionId?: string
  gradeId?: string
  courseId?: string
  studentName?: string
  rollNumber?: string | null
  schoolTransportOptedIn?: boolean
  hostelOptedIn?: boolean
}

export function CreateStudentFeeForm({ preset = null }: { preset?: StudentFeePreset | null }) {
  const router = useRouter()
  const { data: coursesData } = useCourses()
  const [selectedCourseId, setSelectedCourseId] = useState(preset?.courseId || "")
  const [selectedGradeId, setSelectedGradeId] = useState(preset?.gradeId || "")
  const [selectedSectionId, setSelectedSectionId] = useState(preset?.sectionId || "")
  const [discountPercentage, setDiscountPercentage] = useState(0)

  const { data: gradesData } = useGrades(selectedCourseId || undefined)
  const { data: sectionsData } = useSections(selectedGradeId || undefined)
  const { data: enrollmentsData } = useEnrollments(
    selectedSectionId ? { sectionId: selectedSectionId } : undefined,
    { enabled: !!selectedSectionId },
  )
  const { data: sectionFeesData } = useSectionFees(
    selectedSectionId ? { sectionId: selectedSectionId } : undefined,
  )
  const { data: feeHeadsData } = useFeeHeads()

  const createStudentFee = useCreateStudentFee()

  const courses: Course[] = useMemo(() => {
    const rows = (coursesData as { data?: { rows?: Course[] } } | undefined)?.data?.rows
    return Array.isArray(rows) ? rows : []
  }, [coursesData])

  const grades: Grade[] = useMemo(() => {
    const rows = (gradesData as { rows?: Grade[] } | undefined)?.rows
    return Array.isArray(rows) ? rows : []
  }, [gradesData])

  const sections: Section[] = useMemo(() => {
    const rows = (sectionsData as { data?: { rows?: Section[] } } | undefined)?.data?.rows
    return Array.isArray(rows) ? rows : []
  }, [sectionsData])

  const enrollments: Enrollment[] = useMemo(() => {
    const rows = Array.isArray(enrollmentsData) ? enrollmentsData : []
    if (preset?.enrollmentId && !rows.some((row) => row.id === preset.enrollmentId)) {
      return [
        {
          id: preset.enrollmentId,
          rollNumber: preset.rollNumber || "",
          schoolTransportOptedIn: Boolean(preset.schoolTransportOptedIn),
          hostelOptedIn: Boolean(preset.hostelOptedIn),
          student: {
            firstName: preset.studentName || "Selected student",
            lastName: "",
          },
        } as Enrollment,
        ...rows,
      ]
    }
    return rows
  }, [enrollmentsData, preset])

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    watch,
  } = useForm<CreateStudentFeeRequest>({
    defaultValues: {
      enrollmentId: preset?.enrollmentId || "",
      totalActualFee: 0,
      totalNegotiatedFee: 0,
      allocationMethod: "equal",
      discountType: undefined,
      discountValue: 0,
      heads: [],
    },
  })

  useEffect(() => {
    if (!preset?.enrollmentId) return
    if (preset.courseId) setSelectedCourseId(preset.courseId)
    if (preset.gradeId) setSelectedGradeId(preset.gradeId)
    if (preset.sectionId) setSelectedSectionId(preset.sectionId)
    setValue("enrollmentId", preset.enrollmentId)
  }, [preset, setValue])

  const selectedEnrollmentId = watch("enrollmentId")
  const selectedEnrollment = useMemo(
    () => enrollments.find((enrollment) => enrollment.id === selectedEnrollmentId) || null,
    [enrollments, selectedEnrollmentId],
  )

  const sectionFee = useMemo(() => {
    if (!sectionFeesData || !selectedSectionId) return null
    const fees = Array.isArray(sectionFeesData) ? sectionFeesData : []
    const inSection = fees.filter((fee: { sectionId: string; academicYearId?: string }) => fee.sectionId === selectedSectionId)
    const yearId = selectedEnrollment?.academicYearId
    if (yearId) {
      const forYear = inSection.find((fee) => fee.academicYearId === yearId)
      if (forYear) return forYear
    }
    return inSection[0] || null
  }, [sectionFeesData, selectedSectionId, selectedEnrollment?.academicYearId])

  const transportHead = useMemo(() => findTransportFeeHead(feeHeadsData || []), [feeHeadsData])
  const hostelHead = useMemo(() => findHostelFeeHead(feeHeadsData || []), [feeHeadsData])
  const optedIn = Boolean(selectedEnrollment?.schoolTransportOptedIn)
  const hostelOptedIn = Boolean(selectedEnrollment?.hostelOptedIn || preset?.hostelOptedIn)
  const { data: transportPreview } = useTransportFeePreview(
    { enrollmentId: selectedEnrollmentId || undefined },
    optedIn && Boolean(selectedEnrollmentId),
  )
  const { data: hostelPreview } = useHostelFeePreview(
    { enrollmentId: selectedEnrollmentId || undefined },
    hostelOptedIn && Boolean(selectedEnrollmentId),
  )
  const sectionHeads = useMemo(() => {
    let heads = withTransportFeeHead(sectionFee?.heads || [], transportHead, optedIn)
    if (!optedIn || !transportHead) {
      heads = heads.filter((head) => head.feeHeadId !== transportHead?.id)
    } else {
      const amount = Number(transportPreview?.amount ?? 0)
      heads = heads.map((head) =>
        head.feeHeadId === transportHead.id ? { ...head, amount, actualAmount: amount, negotiatedAmount: amount } : head,
      )
    }
    heads = withHostelFeeHead(heads, hostelHead, hostelOptedIn)
    if (!hostelOptedIn || !hostelHead) {
      heads = heads.filter((head) => head.feeHeadId !== hostelHead?.id)
    } else {
      const amount = Number(hostelPreview?.amount ?? 0)
      heads = heads.map((head) =>
        head.feeHeadId === hostelHead.id ? { ...head, amount, actualAmount: amount, negotiatedAmount: amount } : head,
      )
    }
    return heads
  }, [sectionFee, optedIn, transportHead, transportPreview?.amount, hostelOptedIn, hostelHead, hostelPreview?.amount])

  const totalActualFee = useMemo(() => {
    if (!sectionHeads.length) return 0
    return sectionHeads.reduce((sum, head) => sum + Number(head.amount ?? head.actualAmount ?? 0), 0)
  }, [sectionHeads])

  const { fields, replace } = useFieldArray({
    control,
    name: "heads",
  })

  useEffect(() => {
    if (sectionHeads.length > 0) {
      replace(
        sectionHeads.map((head) => {
          const amount = Number(head.amount ?? head.actualAmount ?? 0)
          return { feeHeadId: head.feeHeadId, actualAmount: amount, negotiatedAmount: amount }
        }),
      )
      setValue("totalActualFee", totalActualFee)
      setValue("totalNegotiatedFee", totalActualFee)
    } else {
      replace([])
      setValue("totalActualFee", 0)
      setValue("totalNegotiatedFee", 0)
    }
  }, [sectionHeads, totalActualFee, replace, setValue])

  const recalculateNegotiatedAmounts = useCallback(
    (discountVal: number, discType: string | undefined) => {
      if (!sectionHeads.length || !totalActualFee) return

      const discount = discType === "percentage" ? (discountVal / 100) * totalActualFee : discountVal
      const ratio = totalActualFee > 0 ? (totalActualFee - discount) / totalActualFee : 1

      replace(
        sectionHeads.map((head) => {
          const amount = Number(head.amount ?? head.actualAmount ?? 0)
          return {
            feeHeadId: head.feeHeadId,
            actualAmount: amount,
            negotiatedAmount: Math.round((amount * ratio * 100) / 100),
          }
        }),
      )
      setValue("totalNegotiatedFee", Math.round((totalActualFee - discount) * 100) / 100)
    },
    [sectionHeads, totalActualFee, replace, setValue],
  )

  const discountType = watch("discountType")
  const discountValue = watch("discountValue")

  const handleDiscountTypeChange = (value: string) => {
    setValue("discountType", value)
    setValue("discountValue", 0)
    setDiscountPercentage(0)
    if (sectionHeads.length > 0) {
      replace(
        sectionHeads.map((head) => {
          const amount = Number(head.amount ?? head.actualAmount ?? 0)
          return { feeHeadId: head.feeHeadId, actualAmount: amount, negotiatedAmount: amount }
        }),
      )
      setValue("totalNegotiatedFee", totalActualFee)
    }
  }

  const handleDiscountValueChange = (event: ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(event.target.value) || 0
    setValue("discountValue", val)
    const pct = totalActualFee > 0 ? (val / totalActualFee) * 100 : 0
    setDiscountPercentage(Math.round(pct * 100) / 100)
    recalculateNegotiatedAmounts(val, "fixed")
  }

  const handleDiscountPercentageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const pct = parseFloat(event.target.value) || 0
    setDiscountPercentage(pct)
    const val = (pct / 100) * totalActualFee
    setValue("discountValue", Math.round(val * 100) / 100)
    recalculateNegotiatedAmounts(pct, "percentage")
  }

  const goBack = () => router.push("/student-fees")

  const onSubmit = async (data: CreateStudentFeeRequest) => {
    try {
      await createStudentFee.mutateAsync({
        ...data,
        discountValue: data.discountType === "percentage" ? discountPercentage : data.discountValue,
      })
      reset()
      goBack()
    } catch {
      // toast from hook
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Card className="max-w-3xl border-border/60">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10">
              <UserCheck className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle>{preset ? "Custom fee" : "Student fee"}</CardTitle>
              <CardDescription>
                {preset
                  ? "Create a custom record for this student from the section default."
                  : "Pick the student, then adjust discount and negotiated heads if needed."}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="courseId">
                Course <span className="text-destructive">*</span>
              </Label>
              <Select
                value={selectedCourseId}
                onValueChange={(value) => {
                  setSelectedCourseId(value)
                  setSelectedGradeId("")
                  setSelectedSectionId("")
                  setValue("enrollmentId", "")
                }}
              >
                <SelectTrigger id="courseId">
                  <SelectValue placeholder="Select course" />
                </SelectTrigger>
                <SelectContent>
                  {courses.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.courseName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="gradeId">
                Grade <span className="text-destructive">*</span>
              </Label>
              <Select
                value={selectedGradeId}
                onValueChange={(value) => {
                  setSelectedGradeId(value)
                  setSelectedSectionId("")
                  setValue("enrollmentId", "")
                }}
                disabled={!selectedCourseId}
              >
                <SelectTrigger id="gradeId">
                  <SelectValue placeholder="Select grade" />
                </SelectTrigger>
                <SelectContent>
                  {grades.map((grade) => (
                    <SelectItem key={grade.id} value={grade.id}>
                      {grade.gradeName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="sectionId">
                Section <span className="text-destructive">*</span>
              </Label>
              <Select
                value={selectedSectionId}
                onValueChange={(value) => {
                  setSelectedSectionId(value)
                  setValue("enrollmentId", "")
                }}
                disabled={!selectedGradeId}
              >
                <SelectTrigger id="sectionId">
                  <SelectValue placeholder="Select section" />
                </SelectTrigger>
                <SelectContent>
                  {sections.map((section) => (
                    <SelectItem key={section.id} value={section.id}>
                      {section.sectionName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="enrollmentId">
              Student <span className="text-destructive">*</span>
            </Label>
            <Select
              value={watch("enrollmentId")}
              onValueChange={(value) => setValue("enrollmentId", value)}
              disabled={!selectedSectionId}
            >
              <SelectTrigger id="enrollmentId">
                <SelectValue placeholder="Select student" />
              </SelectTrigger>
              <SelectContent>
                {enrollments.map((enrollment) => (
                  <SelectItem key={enrollment.id} value={enrollment.id}>
                    {enrollment.student?.firstName} {enrollment.student?.lastName} ({enrollment.rollNumber})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="totalActualFee">
                Actual Fee <span className="text-destructive">*</span>
              </Label>
              <Input
                id="totalActualFee"
                type="number"
                placeholder="0"
                value={totalActualFee}
                disabled
                className="bg-muted"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="totalNegotiatedFee">
                Negotiated Fee <span className="text-destructive">*</span>
              </Label>
              <Input
                id="totalNegotiatedFee"
                type="number"
                placeholder="0"
                disabled
                className="bg-muted"
                {...register("totalNegotiatedFee", { valueAsNumber: true })}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="discountType">Discount Type</Label>
              <Select value={discountType || ""} onValueChange={handleDiscountTypeChange}>
                <SelectTrigger id="discountType">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percentage">Percentage</SelectItem>
                  <SelectItem value="fixed">Fixed Amount</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="discountValue">Discount Value</Label>
              <Input
                id="discountValue"
                type="number"
                placeholder="0"
                value={discountValue || ""}
                onChange={handleDiscountValueChange}
                disabled={!discountType || discountType === "percentage"}
                className={!discountType || discountType === "percentage" ? "bg-muted" : ""}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="discountPercentage">Discount %</Label>
              <Input
                id="discountPercentage"
                type="number"
                placeholder="0"
                value={discountPercentage || ""}
                onChange={handleDiscountPercentageChange}
                disabled={!discountType || discountType === "fixed"}
                className={!discountType || discountType === "fixed" ? "bg-muted" : ""}
              />
            </div>
          </div>

          <div className="space-y-3">
            <Label>Fee Heads</Label>
            {fields.length === 0 && (
              <p className="text-sm text-muted-foreground">
                {selectedSectionId
                  ? "No fee heads configured for this section."
                  : "Select a section to load fee heads."}
              </p>
            )}

            {fields.map((field, index) => {
              const head = sectionHeads[index]
              return (
                <div key={field.id} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-end">
                  <div className="min-w-0 flex-1 space-y-1">
                    <Label className="text-xs">Fee Head</Label>
                    <Input value={head?.feeHead?.name || "Unknown Head"} disabled className="bg-muted" />
                    {head?.feeHeadId === transportHead?.id && optedIn ? (
                      <p className="text-xs text-muted-foreground">
                        {transportPreview?.pickupPoint?.name || transportPreview?.area?.name
                          ? `From pickup ${transportPreview.pickupPoint?.name || "point"} · ${transportPreview.area?.name || "area"}`
                          : transportPreview?.reason === "no_area"
                            ? "Opted into transport, but no pickup point is assigned yet"
                            : "Selected because this student opted into school transport"}
                      </p>
                    ) : null}
                    {head?.feeHeadId === hostelHead?.id && hostelOptedIn ? (
                      <p className="text-xs text-muted-foreground">
                        {hostelPreview?.roomType?.name
                          ? `From room type ${hostelPreview.roomType.name}${hostelPreview.room?.roomNumber ? ` · ${hostelPreview.room.roomNumber}` : ""}`
                          : hostelPreview?.reason === "no_allocation"
                            ? "Opted into hostel, but no room is allocated yet"
                            : hostelPreview?.reason === "no_rate"
                              ? "Room type is not priced yet"
                              : "Selected because this student opted in as a hosteler"}
                      </p>
                    ) : null}
                    <input type="hidden" {...register(`heads.${index}.feeHeadId`)} />
                  </div>
                  <div className="w-full space-y-1 sm:w-28">
                    <Label className="text-xs">Actual</Label>
                    <Input type="number" value={head?.amount ?? head?.actualAmount ?? 0} disabled className="bg-muted" />
                    <input type="hidden" {...register(`heads.${index}.actualAmount`, { valueAsNumber: true })} />
                  </div>
                  <div className="w-full space-y-1 sm:w-28">
                    <Label className="text-xs">Negotiated</Label>
                    <Input
                      type="number"
                      placeholder="0"
                      {...register(`heads.${index}.negotiatedAmount`, { valueAsNumber: true })}
                    />
                  </div>
                </div>
              )
            })}
          </div>

          <div className="flex justify-end gap-3 border-t pt-4">
            <Button type="button" variant="outline" onClick={goBack}>
              Cancel
            </Button>
            <Button type="submit" disabled={createStudentFee.isPending || !watch("enrollmentId")}>
              {createStudentFee.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Student Fee
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  )
}
