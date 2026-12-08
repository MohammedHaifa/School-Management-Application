"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import {
  Check,
  MoreVertical,
  Plus,
  RotateCcw,
  Send,
  User,
  X,
  Ban,
  Undo2,
} from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { toast } from "@/components/ui/sonner"
import { cn } from "@/lib/utils"
import * as leaveApi from "@/lib/api/leave"
import type { LeaveRequest } from "@/lib/api/leave"
import { LeaveActionDialog } from "@/components/leave/leave-action-dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const statusStyles: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700 dark:bg-slate-900/40 dark:text-slate-300",
  pending: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
  partially_approved: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  approved: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
  rejected: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  withdrawn: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  cancelled: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
}

function applicantName(req: LeaveRequest) {
  if (req.employee?.fullName) return req.employee.fullName
  if (req.student) return `${req.student.firstName} ${req.student.lastName}`.trim()
  return "Unknown"
}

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

type ActionKind = "withdraw" | "cancel" | "reject" | null

export default function LeaveRequestsPage() {
  const [requests, setRequests] = useState<LeaveRequest[]>([])
  const [loading, setLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState("all")
  const [typeFilter, setTypeFilter] = useState("all")
  const [action, setAction] = useState<{ kind: ActionKind; id: string } | null>(null)
  const [acting, setActing] = useState(false)

  const fetch = useCallback(async () => {
    setLoading(true)
    try {
      const data = await leaveApi.getLeaveRequests()
      setRequests(data)
    } catch (e: any) {
      toast.error(e?.message || "Failed to load leave requests")
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    fetch()
  }, [fetch])

  const handleSubmit = async (id: string) => {
    try {
      await leaveApi.submitLeaveRequest(id)
      toast.success("Leave submitted")
      fetch()
    } catch (e: any) {
      toast.error(e?.message || "Failed to submit")
    }
  }

  const handleAction = async (remarks: string) => {
    if (!action) return
    setActing(true)
    try {
      if (action.kind === "withdraw") {
        await leaveApi.withdrawLeaveRequest(action.id, remarks)
        toast.success("Leave withdrawn")
      } else if (action.kind === "cancel") {
        await leaveApi.cancelLeaveRequest(action.id, remarks)
        toast.success("Approved leave cancelled")
      } else if (action.kind === "reject") {
        await leaveApi.rejectLeaveRequest(action.id, undefined, remarks)
        toast.success("Leave rejected")
      }
      fetch()
    } catch (e: any) {
      toast.error(e?.message || "Failed to update leave")
    } finally {
      setActing(false)
    }
  }

  const handleApprove = async (id: string) => {
    try {
      await leaveApi.approveLeaveRequest(id)
      toast.success("Leave approved")
      fetch()
    } catch (e: any) {
      toast.error(e?.message || "Failed to approve")
    }
  }

  const filtered = requests.filter((row) => {
    if (statusFilter !== "all" && row.status !== statusFilter) return false
    if (typeFilter !== "all" && row.applicantType !== typeFilter) return false
    return true
  })

  const columns = [
    { field: "applicant", headerName: "Applicant" },
    { field: "leaveCategory", headerName: "Category" },
    { field: "dates", headerName: "Dates" },
    { field: "calculatedDays", headerName: "Days" },
    { field: "status", headerName: "Status" },
    { field: "reason", headerName: "Reason" },
  ]

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Leave", href: "/leave" },
          { label: "Requests" },
        ]}
      />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Leave Requests"
          description="Review and manage student and staff leave applications"
        >
          <Button asChild>
            <Link href="/leave/apply">
              <Plus className="mr-2 h-4 w-4" />
              New request
            </Link>
          </Button>
        </PageHeader>

        <div className="flex flex-wrap gap-3">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="partially_approved">Partially approved</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
              <SelectItem value="withdrawn">Withdrawn</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Students & staff</SelectItem>
              <SelectItem value="student">Students</SelectItem>
              <SelectItem value="employee">Staff</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <DynamicDataTable
          data={filtered}
          apiColumns={columns}
          isLoading={loading}
          idField="id"
          searchPlaceholder="Search by applicant, category, reason..."
          selectable={false}
          renderCell={({ row, field }: { row: LeaveRequest; field: string; value: unknown }) => {
            if (field === "applicant") {
              return (
                <div className="flex items-center gap-2 min-w-[140px]">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10">
                    <User className="h-4 w-4 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium truncate">{applicantName(row)}</p>
                    <p className="text-xs text-muted-foreground capitalize">
                      {row.applicantType === "student" ? "Student" : "Staff"}
                    </p>
                  </div>
                </div>
              )
            }
            if (field === "leaveCategory") {
              return (
                <span className="text-sm">
                  {row.leaveCategory?.name || "—"}
                </span>
              )
            }
            if (field === "dates") {
              return (
                <span className="text-sm text-muted-foreground whitespace-nowrap">
                  {formatDate(row.startDate)} – {formatDate(row.endDate)}
                </span>
              )
            }
            if (field === "calculatedDays") {
              return (
                <span className="text-sm font-medium">
                  {row.calculatedDays ?? "—"}
                </span>
              )
            }
            if (field === "status") {
              return (
                <Badge
                  variant="secondary"
                  className={cn("capitalize", statusStyles[row.status] || "")}
                >
                  {row.status.replace(/_/g, " ")}
                </Badge>
              )
            }
            if (field === "reason") {
              return (
                <span className="text-sm text-muted-foreground line-clamp-1 max-w-[220px]">
                  {row.reason || "—"}
                </span>
              )
            }
            return undefined
          }}
          renderActions={(row: LeaveRequest) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href={`/leave/requests/${row.id}`}>
                    <User className="mr-2 h-4 w-4" />
                    View
                  </Link>
                </DropdownMenuItem>
                {row.status === "draft" && (
                  <DropdownMenuItem onClick={() => handleSubmit(row.id)}>
                    <Send className="mr-2 h-4 w-4" />
                    Submit
                  </DropdownMenuItem>
                )}
                {(row.status === "pending" || row.status === "partially_approved") && (
                  <>
                    <DropdownMenuItem onClick={() => handleApprove(row.id)}>
                      <Check className="mr-2 h-4 w-4" />
                      Approve
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setAction({ kind: "reject", id: row.id })}>
                      <X className="mr-2 h-4 w-4" />
                      Reject
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => setAction({ kind: "withdraw", id: row.id })}>
                      <Undo2 className="mr-2 h-4 w-4" />
                      Withdraw
                    </DropdownMenuItem>
                  </>
                )}
                {row.status === "approved" && (
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => setAction({ kind: "cancel", id: row.id })}
                  >
                    <Ban className="mr-2 h-4 w-4" />
                    Cancel approved leave
                  </DropdownMenuItem>
                )}
                {(row.status === "rejected" || row.status === "cancelled") && (
                  <DropdownMenuItem asChild>
                    <Link href="/leave/apply">
                      <RotateCcw className="mr-2 h-4 w-4" />
                      Reapply
                    </Link>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />
      </motion.div>

      <LeaveActionDialog
        open={!!action}
        onOpenChange={(open) => {
          if (!open) setAction(null)
        }}
        title={
          action?.kind === "withdraw"
            ? "Withdraw leave"
            : action?.kind === "cancel"
              ? "Cancel approved leave"
              : "Reject leave"
        }
        description="This is recorded on the request."
        confirmLabel={
          action?.kind === "withdraw" ? "Withdraw" : action?.kind === "cancel" ? "Cancel leave" : "Reject"
        }
        required
        destructive={action?.kind !== "withdraw"}
        pending={acting}
        onConfirm={handleAction}
      />
    </>
  )
}
