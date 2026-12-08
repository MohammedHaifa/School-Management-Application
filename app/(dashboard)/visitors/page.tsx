"use client"

import { useState } from "react"
import Link from "next/link"
import { Plus, ShieldQuestion } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PageHeader } from "@/components/shared/page-header"
import { Can } from "@/components/shared/can"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { CreateVisitorDialog } from "@/components/visitors/create-visitor-dialog"
import { VisitorDetailDialog } from "@/components/visitors/visitor-detail-dialog"
import { VisitorActions, visitorDisplayName } from "@/components/visitors/visitor-actions"
import { VisitorRejectDialog } from "@/components/visitors/visitor-reject-dialog"
import { VisitorConfirmDialog } from "@/components/visitors/visitor-confirm-dialog"
import { useVisitors, useVisitorPurposes, useActiveVisitors, useCheckIn, useCheckOut, useApproveVisitor, useRejectVisitor, useCancelVisitor } from "@/hooks/use-visitors"
import { EmptyState } from "@/components/shared/empty-state"
import { useRouter } from "next/navigation"
import { usePermission } from "@/hooks/use-permission"
import type { Visitor } from "@/lib/api/visitors"
import { format } from "date-fns"
import type { ColumnDef } from "@tanstack/react-table"
import { cn } from "@/lib/utils"

const approvalColors: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  approved: "bg-emerald-100 text-emerald-800 border-emerald-200",
  rejected: "bg-red-100 text-red-800 border-red-200",
  not_required: "bg-slate-100 text-slate-600 border-slate-200",
}

const statusColors: Record<string, string> = {
  scheduled: "bg-blue-100 text-blue-800 border-blue-200",
  checked_in: "bg-emerald-100 text-emerald-800 border-emerald-200",
  checked_out: "bg-slate-100 text-slate-600 border-slate-200",
  cancelled: "bg-red-100 text-red-800 border-red-200",
}

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

function formatStamp(value?: string) {
  if (!value) return "—"
  return format(new Date(value), "d MMM, HH:mm")
}

function isOverdueCheckout(v: Visitor) {
  if (v.status !== "checked_in" || !v.checkInTime) return false
  return Date.now() - new Date(v.checkInTime).getTime() > 2 * 60 * 60 * 1000
}

export default function VisitorsPage() {
  const router = useRouter()
  const canWrite = usePermission("visitors:write")
  const [showCreate, setShowCreate] = useState(false)
  const [tab, setTab] = useState("today")
  const [visitDate, setVisitDate] = useState(todayIso)
  const [selected, setSelected] = useState<Visitor | null>(null)
  const [rejectTarget, setRejectTarget] = useState<Visitor | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Visitor | null>(null)
  const { data: purposes, isLoading: purposesLoading } = useVisitorPurposes()
  const noPurposes = !purposesLoading && (purposes || []).length === 0

  const filters: Record<string, string> | undefined =
    tab === "today" ? { date: visitDate } :
    tab === "campus" ? { status: "checked_in" } :
    tab === "pending" ? { approvalStatus: "pending" } :
    undefined

  const { data: visitors, isLoading } = useVisitors(filters)
  const { data: todayVisitors } = useVisitors({ date: visitDate })
  const { data: campusVisitors } = useActiveVisitors()
  const { data: pendingVisitors } = useVisitors({ approvalStatus: "pending" })

  const filteredVisitors = visitors || []
  const overdueOnCampus = (campusVisitors || []).filter(isOverdueCheckout).length
  const pendingForMe = (pendingVisitors || []).filter((v) => v.canApprove).length

  const checkIn = useCheckIn()
  const checkOut = useCheckOut()
  const approve = useApproveVisitor()
  const reject = useRejectVisitor()
  const cancel = useCancelVisitor()
  const actionPending =
    checkIn.isPending || checkOut.isPending || approve.isPending || reject.isPending || cancel.isPending

  const rowActions = {
    onCheckIn: (v: Visitor) => checkIn.mutate(v.id),
    onCheckOut: (v: Visitor) => checkOut.mutate(v.id),
    onApprove: (v: Visitor) => approve.mutate(v.id),
    onReject: (v: Visitor) => setRejectTarget(v),
    onCancel: (v: Visitor) => setCancelTarget(v),
  }

  const columns: ColumnDef<Visitor>[] = [
    {
      header: "Visitor",
      accessorKey: "visitorName",
      cell: ({ row }) => {
        const v = row.original
        const name = v.visitorType === "registered" ? v.parentName : v.visitorName
        return (
          <button type="button" className="text-left" onClick={() => setSelected(v)}>
            <div className="font-medium hover:underline">{name || "—"}</div>
            <div className="text-xs text-muted-foreground">{v.visitorPhone || "—"}</div>
          </button>
        )
      },
    },
    {
      header: "Type",
      accessorKey: "visitorType",
      cell: ({ row }) => (
        <Badge variant="outline" className="capitalize">
          {row.original.visitorType === "registered" ? "Parent" : "Visitor"}
        </Badge>
      ),
    },
    {
      header: "Purpose",
      accessorKey: "purposeName",
      cell: ({ row }) => {
        const kids = row.original.students || []
        return (
          <div>
            <div>{row.original.purposeName || "—"}</div>
            {kids.length > 0 ? (
              <div className="text-xs text-muted-foreground">
                {kids.map((s) => `${s.firstName} ${s.lastName}`).join(", ")}
              </div>
            ) : null}
          </div>
        )
      },
    },
    {
      header: "Point of Contact",
      accessorKey: "pointOfContactName",
      cell: ({ row }) => row.original.pointOfContactName || "—",
    },
    {
      header: "Approval",
      accessorKey: "approvalStatus",
      cell: ({ row }) => {
        const s = row.original.approvalStatus
        return (
          <Badge variant="outline" className={cn("capitalize", approvalColors[s] || "")}>
            {s.replace(/_/g, " ")}
          </Badge>
        )
      },
    },
    {
      header: "Status",
      accessorKey: "status",
      cell: ({ row }) => {
        const s = row.original.status
        return (
          <Badge variant="outline" className={cn("capitalize", statusColors[s] || "")}>
            {s.replace(/_/g, " ")}
          </Badge>
        )
      },
    },
    {
      header: "Expected",
      accessorKey: "expectedAt",
      cell: ({ row }) => formatStamp(row.original.expectedAt),
    },
    {
      header: "Check In",
      accessorKey: "checkInTime",
      cell: ({ row }) => (
        <span className={cn(isOverdueCheckout(row.original) && "font-medium text-amber-700")}>
          {formatStamp(row.original.checkInTime)}
          {isOverdueCheckout(row.original) ? " · overdue" : ""}
        </span>
      ),
    },
    {
      header: "Check Out",
      accessorKey: "checkOutTime",
      cell: ({ row }) => formatStamp(row.original.checkOutTime),
    },
    {
      header: "",
      id: "actions",
      cell: ({ row }) => (
        <VisitorActions visitor={row.original} pending={actionPending} {...rowActions} />
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs items={[{ label: "Visitors" }]} />
      <PageHeader title="Visitors" description="Manage campus visitors and approvals">
        <div className="flex gap-2">
          {pendingForMe > 0 ? (
            <Button variant="outline" onClick={() => setTab("pending")}>
              Approvals
              <Badge variant="secondary" className="ml-2 h-5 min-w-5 px-1.5">
                {pendingForMe}
              </Badge>
            </Button>
          ) : null}
          <Can permission="visitors:write">
            <Button variant="outline" asChild>
              <Link href="/visitors/manage-purposes">
                <ShieldQuestion className="h-4 w-4 mr-2" />
                Manage Purposes
              </Link>
            </Button>
            <Button onClick={() => setShowCreate(true)} disabled={noPurposes}>
              <Plus className="h-4 w-4 mr-2" />
              New Visitor
            </Button>
          </Can>
        </div>
      </PageHeader>

      {noPurposes ? (
        <EmptyState
          icon={ShieldQuestion}
          title="Add a purpose first"
          description="Reception needs visit purposes — and who approves them — before anyone can be registered."
          action={
            canWrite
              ? { label: "Manage purposes", onClick: () => router.push("/visitors/manage-purposes") }
              : undefined
          }
        />
      ) : null}

      {noPurposes ? null : (
        <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Today" value={String((todayVisitors || []).length)} hint="Expected or registered today" />
        <Kpi label="On campus" value={String((campusVisitors || []).length)} hint={overdueOnCampus ? `${overdueOnCampus} overdue checkout` : "Checked in now"} />
        <Kpi label="Pending" value={String((pendingVisitors || []).length)} hint="Waiting for approval" />
        <Kpi
          label="Checked out today"
          value={String((todayVisitors || []).filter((v) => v.status === "checked_out").length)}
          hint="Finished visits"
        />
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="today">Today</TabsTrigger>
            <TabsTrigger value="campus">On campus</TabsTrigger>
            <TabsTrigger value="pending" className="gap-2">
              Pending approval
              {pendingForMe > 0 ? (
                <Badge variant="secondary" className="h-5 min-w-5 px-1.5">
                  {pendingForMe}
                </Badge>
              ) : null}
            </TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>
        </Tabs>
        {tab === "today" ? (
          <Input
            type="date"
            value={visitDate}
            onChange={(e) => setVisitDate(e.target.value)}
            className="h-9 w-[180px]"
          />
        ) : null}
      </div>

      <DynamicDataTable
        data={filteredVisitors}
        columns={columns}
        isLoading={isLoading}
        searchPlaceholder="Search visitors..."
      />
        </>
      )}

      {showCreate && <CreateVisitorDialog open={showCreate} onOpenChange={setShowCreate} />}
      <VisitorDetailDialog
        visitor={selected}
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
        pending={actionPending}
        {...rowActions}
      />
      <VisitorRejectDialog
        open={!!rejectTarget}
        onOpenChange={(open) => !open && setRejectTarget(null)}
        visitorName={rejectTarget ? visitorDisplayName(rejectTarget) : null}
        pending={reject.isPending}
        onConfirm={async (reason) => {
          if (!rejectTarget) return
          await reject.mutateAsync({ id: rejectTarget.id, reason })
          setRejectTarget(null)
        }}
      />
      <VisitorConfirmDialog
        open={!!cancelTarget}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title="Cancel visit"
        description={
          cancelTarget
            ? `Cancel the visit for ${visitorDisplayName(cancelTarget) || "this visitor"}? They will not be checked in.`
            : "Cancel this visit?"
        }
        confirmLabel="Cancel visit"
        destructive
        pending={cancel.isPending}
        onConfirm={async () => {
          if (!cancelTarget) return
          await cancel.mutateAsync(cancelTarget.id)
          setCancelTarget(null)
        }}
      />
    </div>
  )
}

function Kpi({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card className="border-border/60 py-0 shadow-sm">
      <CardContent className="px-4 py-3">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-2xl font-semibold tabular-nums">{value}</p>
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  )
}