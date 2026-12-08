"use client"

import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Calendar,
  User,
  Phone,
  MapPin,
  FileText,
  Heart,
  LayoutDashboard,
  ArrowRight,
} from "lucide-react"
import { staffStudentDashboardHref, type Student } from "@/lib/api/students"
import { toast } from "@/components/ui/sonner"

interface ViewStudentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  student: Student | null
}

export function ViewStudentDialog({ open, onOpenChange, student }: ViewStudentDialogProps) {
  const router = useRouter()

  if (!student) return null

  const formatDate = (dateString?: string | null) => {
    if (!dateString) return "—"
    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return "—"
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })
  }

  const dashboardHref = staffStudentDashboardHref(student.enrollmentId)

  const handleOpenDashboard = () => {
    if (!dashboardHref) {
      toast.error("No active enrollment", {
        description: "This student has no enrollment for the current academic year.",
      })
      return
    }
    onOpenChange(false)
    router.push(dashboardHref)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Student Details</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* #15 — Staff entry to shared Student Dashboard */}
          <div className="flex flex-col gap-3 rounded-xl border border-primary/15 bg-gradient-to-br from-indigo-50/80 via-sky-50/50 to-violet-50/60 p-4 dark:from-indigo-950/30 dark:via-slate-900/40 dark:to-violet-950/20 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                <LayoutDashboard className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-foreground">Student Dashboard</p>
                <p className="text-sm text-muted-foreground">
                  Performance, attendance, marks, and teacher notes for this enrollment.
                </p>
              </div>
            </div>
            <Button
              onClick={handleOpenDashboard}
              disabled={!dashboardHref}
              className="shrink-0 w-full sm:w-auto"
              title={
                dashboardHref
                  ? "Open Student Dashboard"
                  : "No active enrollment for dashboard"
              }
            >
              Open Dashboard
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>

          {/* Basic Information */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
              <User className="h-4 w-4" />
              Basic Information
            </div>
            <div className="grid grid-cols-2 gap-4 pl-6">
              <div>
                <p className="text-sm text-muted-foreground">Full Name</p>
                <p className="font-medium">
                  {student.firstName} {student.middleName} {student.lastName}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Date of Birth</p>
                <p className="font-medium">{formatDate(student.dateOfBirth)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Gender</p>
                <Badge variant="secondary" className="capitalize">
                  {student.gender}
                </Badge>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Blood Group</p>
                <Badge variant="outline">{student.bloodGroup}</Badge>
              </div>
            </div>
          </div>

          {/* Personal Details */}
          {(student.aadhaarNumber || student.nationality || student.religion) && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                <FileText className="h-4 w-4" />
                Personal Details
              </div>
              <div className="grid grid-cols-2 gap-4 pl-6">
                {student.aadhaarNumber && (
                  <div>
                    <p className="text-sm text-muted-foreground">Aadhaar Number</p>
                    <p className="font-medium">{student.aadhaarNumber}</p>
                  </div>
                )}
                {student.nationality && (
                  <div>
                    <p className="text-sm text-muted-foreground">Nationality</p>
                    <p className="font-medium">{student.nationality}</p>
                  </div>
                )}
                {student.religion && (
                  <div>
                    <p className="text-sm text-muted-foreground">Religion</p>
                    <p className="font-medium">{student.religion}</p>
                  </div>
                )}
                {student.motherTongue && (
                  <div>
                    <p className="text-sm text-muted-foreground">Mother Tongue</p>
                    <p className="font-medium">{student.motherTongue}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Family Information */}
          {(student.fatherFirstName || student.motherFirstName) && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                <Heart className="h-4 w-4" />
                Family Information
              </div>
              <div className="grid grid-cols-2 gap-4 pl-6">
                {student.fatherFirstName && (
                  <div className="col-span-2">
                    <p className="text-sm text-muted-foreground">Father's Name</p>
                    <p className="font-medium">
                      {student.fatherFirstName} {student.fatherMiddleName} {student.fatherLastName}
                    </p>
                    {student.fatherPhone && (
                      <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                        <Phone className="h-3 w-3" />
                        {student.fatherPhone}
                      </p>
                    )}
                  </div>
                )}
                {student.motherFirstName && (
                  <div className="col-span-2">
                    <p className="text-sm text-muted-foreground">Mother's Name</p>
                    <p className="font-medium">
                      {student.motherFirstName} {student.motherMiddleName} {student.motherLastName}
                    </p>
                    {student.motherPhone && (
                      <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                        <Phone className="h-3 w-3" />
                        {student.motherPhone}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Address */}
          {student.permanentAddress && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                <MapPin className="h-4 w-4" />
                Address
              </div>
              <div className="pl-6">
                <p className="font-medium">{student.permanentAddress}</p>
                <p className="text-sm text-muted-foreground">
                  {student.state} - {student.pincode}
                </p>
              </div>
            </div>
          )}

          {/* Enrollment Info */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
              <Calendar className="h-4 w-4" />
              Enrollment Information
            </div>
            <div className="grid grid-cols-2 gap-4 pl-6">
              <div>
                <p className="text-sm text-muted-foreground">Enrolled On</p>
                <p className="font-medium">{formatDate(student.createdAt)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Last Updated</p>
                <p className="font-medium">{formatDate(student.updatedAt)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Dashboard access</p>
                <p className="font-medium">
                  {student.enrollmentId ? "Available for current year" : "No active enrollment"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
