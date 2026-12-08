"use client"

import { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { motion } from "framer-motion"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/sonner"
import * as leaveApi from "@/lib/api/leave"
import type { DayCalculationResult, LeaveCategory } from "@/lib/api/leave"
import { useStudents } from "@/hooks/use-students"
import { useUpload } from "@/hooks/use-upload"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"

type ApplicantType = "student" | "employee"

function ApplyLeaveForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialType = searchParams.get("type") === "student" ? "student" : "employee"
  const [applicantType, setApplicantType] = useState<ApplicantType>(initialType)
  const [categories, setCategories] = useState<LeaveCategory[]>([])
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    studentId: "",
    leaveCategoryId: "",
    startDate: "",
    endDate: "",
    startFraction: "full_day",
    endFraction: "full_day",
    reason: "",
    supportingDocumentUrl: "",
  })
  const [dayCalc, setDayCalc] = useState<DayCalculationResult | null>(null)
  const [courseId, setCourseId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")
  const { uploadFile } = useUpload()
  const studentFilters = sectionId ? { sectionId } : gradeId ? { gradeId } : undefined
  const { data: studentsData } = useStudents(studentFilters, {
    enabled: applicantType === "student" && !!studentFilters,
  })
  const students = Array.isArray((studentsData as { rows?: unknown[] } | undefined)?.rows)
    ? ((studentsData as { rows: Array<{ id: string; firstName?: string; lastName?: string; admissionNumber?: string }> }).rows)
    : Array.isArray(studentsData)
      ? (studentsData as Array<{ id: string; firstName?: string; lastName?: string; admissionNumber?: string }>)
      : []

  useEffect(() => {
    leaveApi
      .getLeaveCategories(applicantType)
      .then((rows) => {
        const typed = (rows || []).filter((c) => c.applicantType === applicantType && c.isActive !== false)
        setCategories(typed)
        setForm((prev) => ({ ...prev, leaveCategoryId: "" }))
      })
      .catch(() => toast.error("Failed to load leave categories"))
  }, [applicantType])

  const selectedCategory = categories.find((c) => c.id === form.leaveCategoryId)

  useEffect(() => {
    if (!form.startDate || !form.endDate) {
      setDayCalc(null)
      return
    }
    let cancelled = false
    leaveApi
      .calculateLeaveDays({
        startDate: form.startDate,
        endDate: form.endDate,
        startFraction: form.startFraction,
        endFraction: form.endFraction,
      })
      .then((result) => {
        if (!cancelled) setDayCalc(result)
      })
      .catch(() => {
        if (!cancelled) setDayCalc(null)
      })
    return () => {
      cancelled = true
    }
  }, [form.startDate, form.endDate, form.startFraction, form.endFraction])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (applicantType === "student" && !form.studentId) {
      toast.error("Select a student")
      return
    }
    if (selectedCategory?.requireDocuments && !form.supportingDocumentUrl) {
      toast.error("Attach the required supporting document")
      return
    }
    setLoading(true)
    try {
      await leaveApi.createLeaveRequest({
        applicantType,
        studentId: applicantType === "student" ? form.studentId : undefined,
        leaveCategoryId: form.leaveCategoryId,
        startDate: form.startDate,
        endDate: form.endDate,
        startFraction: form.startFraction,
        endFraction: form.endFraction,
        reason: form.reason,
        supportingDocumentUrl: form.supportingDocumentUrl || undefined,
        submit: true,
      })
      toast.success("Leave request submitted")
      router.push("/leave/requests")
    } catch (err: any) {
      toast.error(err?.message || "Failed to create leave request")
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Leave", href: "/leave" },
          { label: "Apply" },
        ]}
      />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6 max-w-2xl"
      >
        <PageHeader
          title="Apply for Leave"
          description={
            applicantType === "student"
              ? "Submit a student leave request. It is linked to the student's active enrollment."
              : "Submit your staff leave request. It is linked to your employee profile."
          }
        />

        <Card>
          <CardHeader>
            <CardTitle>New leave request</CardTitle>
            <CardDescription>
              Select category, dates, and reason. The request is submitted for approval
              (or auto-approved if the category does not require it).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Applicant type</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant={applicantType === "employee" ? "default" : "outline"}
                    onClick={() => {
                      setApplicantType("employee")
                      setForm((prev) => ({ ...prev, studentId: "" }))
                    }}
                  >
                    Staff
                  </Button>
                  <Button
                    type="button"
                    variant={applicantType === "student" ? "default" : "outline"}
                    onClick={() => setApplicantType("student")}
                  >
                    Student
                  </Button>
                </div>
              </div>

              {applicantType === "student" ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Grade & section</Label>
                    <HierarchicalFilter
                      filters={["courses", "grades", "sections"]}
                      values={{ courseId, gradeId, sectionId }}
                      onChange={(v) => {
                        setCourseId(v.courseId || "")
                        setGradeId(v.gradeId || "")
                        setSectionId(v.sectionId || "")
                        setForm((prev) => ({ ...prev, studentId: "" }))
                      }}
                      required={{ sectionId: true }}
                      persistFilters={false}
                      autoSelectFirst={false}
                      compact
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="student-id">Student</Label>
                    <select
                      id="student-id"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={form.studentId}
                      onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                      required
                      disabled={!sectionId && !gradeId}
                    >
                      <option value="">
                        {!sectionId && !gradeId ? "Select grade and section first..." : "Select student..."}
                      </option>
                      {students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {[s.firstName, s.lastName].filter(Boolean).join(" ") || s.admissionNumber || s.id}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="leave-category">Leave category</Label>
                <select
                  id="leave-category"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={form.leaveCategoryId}
                  onChange={(e) => setForm({ ...form, leaveCategoryId: e.target.value })}
                  required
                >
                  <option value="">Select category...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {categories.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {applicantType === "student"
                      ? "No student leave categories found."
                      : "No staff leave categories found."}
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="start-date">Start date</Label>
                  <Input
                    id="start-date"
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="end-date">End date</Label>
                  <Input
                    id="end-date"
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="start-frac">Start day</Label>
                  <select
                    id="start-frac"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={form.startFraction}
                    onChange={(e) => setForm({ ...form, startFraction: e.target.value })}
                  >
                    <option value="full_day">Full day</option>
                    <option value="first_half">First half</option>
                    <option value="second_half">Second half</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="end-frac">End day</Label>
                  <select
                    id="end-frac"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={form.endFraction}
                    onChange={(e) => setForm({ ...form, endFraction: e.target.value })}
                  >
                    <option value="full_day">Full day</option>
                    <option value="first_half">First half</option>
                    <option value="second_half">Second half</option>
                  </select>
                </div>
              </div>

              {dayCalc ? (
                <p className="text-sm rounded-md border bg-muted/40 px-3 py-2">
                  Leave days:{" "}
                  <span className="font-semibold">{dayCalc.calculatedDays}</span>
                  {form.startDate && form.endDate && form.startDate === form.endDate
                    ? " (same-day leave counts as 1 day)"
                    : ""}
                </p>
              ) : null}

              {selectedCategory?.requireDocuments ? (
                <div className="space-y-2">
                  <Label htmlFor="leave-doc">Supporting document</Label>
                  <Input
                    id="leave-doc"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      try {
                        const metadata = await uploadFile.mutateAsync({
                          file,
                          category: "leave",
                          entityId: form.studentId || "staff",
                          documentType: "supporting",
                        })
                        const url =
                          (metadata as { fileUrl?: string } | undefined)?.fileUrl || ""
                        setForm((prev) => ({ ...prev, supportingDocumentUrl: url }))
                      } catch {
                        // toast in hook
                      }
                    }}
                  />
                  {form.supportingDocumentUrl ? (
                    <p className="text-xs text-emerald-600">Document attached.</p>
                  ) : (
                    <p className="text-xs text-muted-foreground">Required for this category.</p>
                  )}
                </div>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="reason">Reason</Label>
                <Textarea
                  id="reason"
                  rows={4}
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  required
                  placeholder="Enter reason for leave..."
                />
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <Button type="submit" disabled={loading}>
                  {loading ? "Submitting..." : "Submit leave"}
                </Button>
                <Button type="button" variant="outline" onClick={() => router.push("/leave")}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </>
  )
}

export default function ApplyLeavePage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading leave form…</div>}>
      <ApplyLeaveForm />
    </Suspense>
  )
}
