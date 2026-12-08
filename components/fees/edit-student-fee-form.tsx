"use client"

import { useEffect, useMemo } from "react"
import { useForm } from "react-hook-form"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { format } from "date-fns"
import { IndianRupee, Loader2, UserCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useDeleteStudentFee, useFeeHeads, useStudentFee, useUpdateStudentFee } from "@/hooks/use-fees"
import type { StudentFee } from "@/lib/api/fees"
import { applyStudentFeeDiscount, studentFeeDiscount } from "@/lib/fees/discount"
import { customizeStudentFeeHref } from "@/lib/fees/student-fee-routes"
import { findTransportFeeHead, withTransportFeeHead } from "@/lib/fees/transport-head"
import { findHostelFeeHead, withHostelFeeHead } from "@/lib/fees/hostel-head"
import { useTransportFeePreview } from "@/hooks/use-transportation"
import { useHostelFeePreview } from "@/hooks/use-hostel"

type EditStudentFeeValues = {
  totalActualFee: number
  totalNegotiatedFee: number
  discountType: string
  discountValue: number
}

function unwrapStudentFee(res: unknown): StudentFee | null {
  if (!res || typeof res !== "object") return null
  const withData = res as { data?: StudentFee }
  if (withData.data && "enrollmentId" in withData.data) return withData.data
  if ("enrollmentId" in (res as StudentFee)) return res as StudentFee
  return null
}

export function EditStudentFeeForm({ studentFeeId }: { studentFeeId: string }) {
  const router = useRouter()
  const { data, isLoading, isError } = useStudentFee(studentFeeId)
  const studentFee = unwrapStudentFee(data)
  const updateStudentFee = useUpdateStudentFee()
  const deleteStudentFee = useDeleteStudentFee()
  const { data: feeHeadsData } = useFeeHeads()
  const transportHead = findTransportFeeHead(feeHeadsData || [])
  const hostelHead = findHostelFeeHead(feeHeadsData || [])
  const optedIn = Boolean(studentFee?.enrollment?.schoolTransportOptedIn)
  const hostelOptedIn = Boolean(studentFee?.enrollment?.hostelOptedIn)
  const { data: transportPreview } = useTransportFeePreview(
    { enrollmentId: studentFee?.enrollmentId },
    optedIn && Boolean(studentFee?.enrollmentId),
  )
  const { data: hostelPreview } = useHostelFeePreview(
    { enrollmentId: studentFee?.enrollmentId },
    hostelOptedIn && Boolean(studentFee?.enrollmentId),
  )
  const displayHeads = useMemo(() => {
    const withTransport = withTransportFeeHead(studentFee?.heads || [], transportHead, optedIn)
    return withHostelFeeHead(withTransport, hostelHead, hostelOptedIn)
  }, [studentFee?.heads, transportHead, optedIn, hostelHead, hostelOptedIn])

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
  } = useForm<EditStudentFeeValues>({
    defaultValues: {
      totalActualFee: 0,
      totalNegotiatedFee: 0,
      discountType: "",
      discountValue: 0,
    },
  })

  useEffect(() => {
    if (!studentFee) return
    if (studentFee.isSectionDefault) {
      router.replace(customizeStudentFeeHref(studentFee))
      return
    }
    const { percent, amount } = studentFeeDiscount(studentFee)
    const stored = studentFee.discountValue || 0
    const isPercent = studentFee.discountType === "percentage"
    reset({
      totalActualFee: studentFee.totalActualFee || 0,
      totalNegotiatedFee: studentFee.totalNegotiatedFee || 0,
      discountType: studentFee.discountType || "",
      discountValue: isPercent ? (stored > 0 && stored <= 100 ? stored : percent) : stored || amount,
    })
  }, [studentFee, reset, router])

  const discountType = watch("discountType")
  const discountValue = watch("discountValue")
  const totalActualFee = watch("totalActualFee")
  const applied = useMemo(
    () => applyStudentFeeDiscount({ totalActualFee, discountType, discountValue }),
    [totalActualFee, discountType, discountValue],
  )
  const goBack = () => router.push("/student-fees")
  const payments = studentFee?.payments || []

  const onSubmit = async (values: EditStudentFeeValues) => {
    if (!studentFee) return
    const next = applyStudentFeeDiscount(values)
    try {
      await updateStudentFee.mutateAsync({
        id: studentFee.id,
        data: {
          totalActualFee: values.totalActualFee,
          totalNegotiatedFee: next.totalNegotiatedFee,
          discountType: next.discountType || "none",
          discountValue: next.discountValue,
          heads: displayHeads.map((head) => ({
            feeHeadId: head.feeHeadId,
            actualAmount: head.actualAmount ?? 0,
            negotiatedAmount: head.negotiatedAmount ?? head.actualAmount ?? 0,
          })),
        },
      })
      goBack()
    } catch {
      // toast from hook
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (isError || !studentFee) {
    return (
      <Card className="max-w-xl border-border/60">
        <CardHeader>
          <CardTitle>Student fee not found</CardTitle>
          <CardDescription>This record may have been deleted, or the link is no longer valid.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" asChild>
            <Link href="/student-fees">Back to student fees</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (studentFee.isSectionDefault) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Card className="max-w-2xl border-border/60">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10">
              <UserCheck className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle>Edit student fee</CardTitle>
              <CardDescription>Update the fee amounts and discount for this student.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="rounded-lg bg-muted/50 p-3">
            <p className="text-sm font-medium">
              {studentFee.enrollment?.student?.firstName} {studentFee.enrollment?.student?.lastName}
            </p>
            <p className="text-xs text-muted-foreground">
              Roll: {studentFee.enrollment?.rollNumber} | Section: {studentFee.enrollment?.section?.sectionName}
            </p>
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
                {...register("totalActualFee", { valueAsNumber: true, min: 0 })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="totalNegotiatedFee">Net payable</Label>
              <Input
                id="totalNegotiatedFee"
                type="number"
                value={applied.totalNegotiatedFee}
                disabled
                className="bg-muted"
              />
              <p className="text-xs text-muted-foreground">Actual fee − discount</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="discountType">Discount Type</Label>
              <Select
                value={discountType || "none"}
                onValueChange={(value) => {
                  const nextType = value === "none" ? "" : value
                  setValue("discountType", nextType)
                  if (!nextType) setValue("discountValue", 0)
                }}
              >
                <SelectTrigger id="discountType">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="percentage">Percentage</SelectItem>
                  <SelectItem value="fixed">Fixed Amount</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="discountValue">
                {discountType === "percentage" ? "Discount %" : "Discount amount"}
              </Label>
              <Input
                id="discountValue"
                type="number"
                placeholder="0"
                disabled={!discountType}
                className={!discountType ? "bg-muted" : ""}
                {...register("discountValue", { valueAsNumber: true, min: 0 })}
              />
            </div>
          </div>

          {applied.discountAmount > 0 && (
            <p className="text-sm text-muted-foreground">
              Discount ₹{applied.discountAmount.toLocaleString("en-IN")} applied. Net payable ₹
              {applied.totalNegotiatedFee.toLocaleString("en-IN")}.
            </p>
          )}

          <div className="space-y-3">
            <Label>Fee Heads</Label>
            {displayHeads.length === 0 ? (
              <p className="text-sm text-muted-foreground">No fee heads on this record.</p>
            ) : (
              displayHeads.map((head) => (
                <div
                  key={head.feeHeadId}
                  className="flex flex-col gap-1 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-medium">{head.feeHead?.name || "Fee head"}</p>
                    {head.feeHeadId === transportHead?.id && optedIn ? (
                      <p className="text-xs text-muted-foreground">
                        {transportPreview?.pickupPoint?.name || transportPreview?.area?.name
                          ? `From pickup ${transportPreview.pickupPoint?.name || "point"} · ${transportPreview.area?.name || "area"}`
                          : "Selected because this student opted into school transport"}
                      </p>
                    ) : null}
                    {head.feeHeadId === hostelHead?.id && hostelOptedIn ? (
                      <p className="text-xs text-muted-foreground">
                        {hostelPreview?.roomType?.name
                          ? `From room type ${hostelPreview.roomType.name}${hostelPreview.room?.roomNumber ? ` · ${hostelPreview.room.roomNumber}` : ""}`
                          : "Selected because this student opted in as a hosteler"}
                      </p>
                    ) : null}
                  </div>
                  <p className="text-sm tabular-nums">
                    ₹{Number(head.actualAmount ?? 0).toLocaleString("en-IN")}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <IndianRupee className="h-4 w-4 text-muted-foreground" />
              <Label>Partial payments</Label>
            </div>
            {payments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
            ) : (
              <div className="overflow-hidden rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 font-medium">Amount</th>
                      <th className="px-3 py-2 font-medium">Method</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((payment) => (
                      <tr key={payment.id} className="border-t">
                        <td className="px-3 py-2">{format(new Date(payment.paymentDate), "d MMM yyyy")}</td>
                        <td className="px-3 py-2 font-medium">₹{Number(payment.amountPaid).toLocaleString("en-IN")}</td>
                        <td className="px-3 py-2 capitalize">{payment.paymentMethod?.replace("_", " ")}</td>
                        <td className="px-3 py-2 capitalize">{payment.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 border-t pt-4">
            <Button type="button" variant="outline" onClick={goBack}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteStudentFee.isPending || (studentFee._count?.payments || 0) > 0}
              onClick={async () => {
                if (!window.confirm("Delete this student fee record?")) return
                try {
                  await deleteStudentFee.mutateAsync(studentFee.id)
                  goBack()
                } catch {
                  // toast from hook
                }
              }}
            >
              {deleteStudentFee.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </Button>
            <Button type="submit" disabled={updateStudentFee.isPending}>
              {updateStudentFee.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Update Student Fee
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  )
}
