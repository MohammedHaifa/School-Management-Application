"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { useReportVehicleDelay, useVehicle } from "@/hooks/use-transportation"
import { ArrowLeft, Clock, Loader2, Send } from "lucide-react"
import { toast } from "@/components/ui/sonner"

export default function ReportVehicleDelayPage() {
  const router = useRouter()
  const params = useParams()
  const id = String(params.id || "")
  const { data: vehicle, isLoading } = useVehicle(id)
  const reportDelay = useReportVehicleDelay()
  const [delayMinutes, setDelayMinutes] = useState("")
  const [remarks, setRemarks] = useState("")
  const [error, setError] = useState("")

  const onSubmit = async () => {
    if (delayMinutes.trim() !== "") {
      const n = Number(delayMinutes)
      if (!Number.isFinite(n) || n < 0) {
        setError("Minutes must be 0 or greater")
        return
      }
    }
    setError("")
    try {
      await reportDelay.mutateAsync({
        vehicleId: id,
        delayMinutes: delayMinutes.trim() === "" ? null : Number(delayMinutes),
        remarks: remarks.trim() || null,
      })
      router.push("/transportation/vehicles")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to notify parents")
    }
  }

  if (isLoading) {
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
          { label: vehicle.name, href: `/transportation/vehicles/${id}/edit` },
          { label: "Report delay" },
        ]}
      />
      <PageHeader
        title="Report delay"
        description={`Notify parents of students on ${vehicle.name}${
          vehicle.registrationNumber ? ` (${vehicle.registrationNumber})` : ""
        }. Vehicle status is not changed.`}
      >
        <Button variant="outline" onClick={() => router.push(`/transportation/vehicles/${id}/edit`)}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
      </PageHeader>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="space-y-6 max-w-2xl">
          <Card>
            <CardHeader className="py-4 px-6">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-primary" />
                <span className="font-semibold">Delay details</span>
              </div>
            </CardHeader>
            <CardContent className="px-6 pb-6 pt-0 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="delayMinutes">Estimated delay (minutes)</Label>
                <Input
                  id="delayMinutes"
                  type="number"
                  min={0}
                  placeholder="e.g. 15"
                  value={delayMinutes}
                  onChange={(e) => setDelayMinutes(e.target.value)}
                />
                {error ? <p className="text-sm text-destructive">{error}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="remarks">Remarks</Label>
                <Textarea
                  id="remarks"
                  rows={3}
                  placeholder="Optional note for parents"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => router.push(`/transportation/vehicles/${id}/edit`)}>
              Cancel
            </Button>
            <Button onClick={onSubmit} disabled={reportDelay.isPending}>
              {reportDelay.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Send className="mr-2 h-4 w-4" />
              )}
              Notify parents
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
