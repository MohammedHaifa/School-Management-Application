"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { ArrowLeft, Loader2 } from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "@/components/ui/sonner"
import * as leaveApi from "@/lib/api/leave"
import type { LeaveRequest } from "@/lib/api/leave"
import { cn } from "@/lib/utils"

function formatDate(value?: string | null) {
  if (!value) return "—"
  try {
    return new Date(value).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
  } catch {
    return String(value).slice(0, 10)
  }
}

export default function LeaveRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const router = useRouter()
  const [request, setRequest] = useState<LeaveRequest | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    leaveApi
      .getLeaveRequestById(id)
      .then(setRequest)
      .catch((e: Error) => {
        toast.error(e.message || "Failed to load leave request")
        router.push("/leave/requests")
      })
      .finally(() => setLoading(false))
  }, [id, router])

  const applicant = request?.employee?.fullName
    || (request?.student
      ? `${request.student.firstName} ${request.student.lastName}`.trim()
      : "—")

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Leave", href: "/leave" },
          { label: "Requests", href: "/leave/requests" },
          { label: "Details" },
        ]}
      />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 max-w-3xl">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/leave/requests")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <PageHeader
            title="Leave request"
            description="Approval chain, documents, and audit history"
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : !request ? (
          <p className="text-sm text-muted-foreground">Request not found.</p>
        ) : (
          <>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg">{applicant}</CardTitle>
                <Badge variant="secondary" className="capitalize">
                  {request.status.replace(/_/g, " ")}
                </Badge>
              </CardHeader>
              <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-muted-foreground">Type</p>
                  <p className="font-medium capitalize">{request.applicantType}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Category</p>
                  <p className="font-medium">{request.leaveCategory?.name || "—"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Dates</p>
                  <p className="font-medium">
                    {formatDate(request.startDate)} – {formatDate(request.endDate)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Days</p>
                  <p className="font-medium">{request.calculatedDays ?? "—"}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-muted-foreground">Reason</p>
                  <p className="font-medium whitespace-pre-wrap">{request.reason || "—"}</p>
                </div>
                {request.supportingDocumentUrl ? (
                  <div className="sm:col-span-2">
                    <p className="text-muted-foreground">Document</p>
                    <a
                      href={request.supportingDocumentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary underline"
                    >
                      Open supporting document
                    </a>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Approval chain</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {(request.approvals || []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No approval steps (auto-approved or draft).</p>
                ) : (
                  (request.approvals || []).map((step) => (
                    <div key={step.id} className="flex items-start justify-between gap-3 text-sm border-b last:border-0 pb-2">
                      <div>
                        <p className="font-medium">
                          Level {step.level} · {step.approverRole.replace(/_/g, " ")}
                        </p>
                        {step.remarks ? (
                          <p className="text-muted-foreground">{step.remarks}</p>
                        ) : null}
                      </div>
                      <Badge variant="outline" className={cn("capitalize", step.status === "approved" && "text-emerald-700")}>
                        {step.status}
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {(request.auditLogs || []).length === 0 ? (
                  <p className="text-muted-foreground">No audit entries yet.</p>
                ) : (
                  (request.auditLogs || []).map((log) => (
                    <div key={log.id} className="flex justify-between gap-3 border-b last:border-0 pb-2">
                      <div>
                        <p className="font-medium capitalize">{log.action.replace(/_/g, " ")}</p>
                        {log.remarks ? <p className="text-muted-foreground">{log.remarks}</p> : null}
                      </div>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDate(log.createdAt)}
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Button variant="outline" asChild>
              <Link href="/leave/requests">Back to list</Link>
            </Button>
          </>
        )}
      </motion.div>
    </>
  )
}
