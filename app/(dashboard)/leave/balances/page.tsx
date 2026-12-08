"use client"

import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { Pencil, Wallet } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "@/components/ui/sonner"
import * as leaveApi from "@/lib/api/leave"
import type { EmployeeLeaveBalance } from "@/lib/api/leave"

function availableBalance(b: EmployeeLeaveBalance) {
  if (b.available != null) return b.available
  return (
    (b.allocated || 0) +
    (b.carriedForward || 0) +
    (b.manualAdjustment || 0) -
    (b.used || 0) -
    (b.pending || 0)
  )
}

export default function LeaveBalancesPage() {
  const [balances, setBalances] = useState<EmployeeLeaveBalance[]>([])
  const [loading, setLoading] = useState(false)
  const [adjusting, setAdjusting] = useState<EmployeeLeaveBalance | null>(null)
  const [amount, setAmount] = useState("")
  const [reason, setReason] = useState("")
  const [saving, setSaving] = useState(false)

  const reload = () => {
    setLoading(true)
    leaveApi
      .getAllBalances()
      .then(setBalances)
      .catch((e: Error) => toast.error(e.message || "Failed to load balances"))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    reload()
  }, [])

  const saveAdjust = async () => {
    if (!adjusting) return
    const n = Number(amount)
    if (!n || Number.isNaN(n)) {
      toast.error("Enter a non-zero adjustment")
      return
    }
    setSaving(true)
    try {
      await leaveApi.adjustBalance(adjusting.employeeId, {
        leaveCategoryId: adjusting.leaveCategoryId,
        academicYearId: adjusting.academicYearId,
        amount: n,
        reason: reason.trim() || undefined,
      })
      toast.success("Balance adjusted")
      setAdjusting(null)
      setAmount("")
      setReason("")
      reload()
    } catch (e: any) {
      toast.error(e?.message || "Failed to adjust balance")
    } finally {
      setSaving(false)
    }
  }

  const columns = [
    { field: "employee", headerName: "Employee" },
    { field: "leaveCategory", headerName: "Category" },
    { field: "academicYear", headerName: "Academic year" },
    { field: "allocated", headerName: "Allocated" },
    { field: "used", headerName: "Used" },
    { field: "pending", headerName: "Pending" },
    { field: "available", headerName: "Available" },
  ]

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Leave", href: "/leave" },
          { label: "Balances" },
        ]}
      />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Leave Balances"
          description="Staff leave allocation, usage, and remaining balance by category"
        />

        <DynamicDataTable
          data={balances}
          apiColumns={columns}
          isLoading={loading}
          idField="id"
          searchPlaceholder="Search by employee or category..."
          selectable={false}
          renderActions={(row: EmployeeLeaveBalance) => (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setAdjusting(row)
                setAmount("")
                setReason("")
              }}
            >
              <Pencil className="h-4 w-4" />
            </Button>
          )}
          renderCell={({ row, field }: { row: EmployeeLeaveBalance; field: string; value: unknown }) => {
            if (field === "employee") {
              return (
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10">
                    <Wallet className="h-4 w-4 text-primary" />
                  </div>
                  <span className="font-medium">{row.employee?.fullName || "N/A"}</span>
                </div>
              )
            }
            if (field === "leaveCategory") {
              return <span className="text-sm">{row.leaveCategory?.name || "N/A"}</span>
            }
            if (field === "academicYear") {
              return (
                <span className="text-sm text-muted-foreground">
                  {row.academicYear?.name || "N/A"}
                </span>
              )
            }
            if (field === "allocated") {
              return <span className="text-sm">{row.allocated}</span>
            }
            if (field === "used") {
              return <span className="text-sm">{row.used}</span>
            }
            if (field === "pending") {
              return <span className="text-sm text-muted-foreground">{row.pending}</span>
            }
            if (field === "available") {
              return <span className="text-sm font-semibold">{availableBalance(row)}</span>
            }
            return undefined
          }}
        />
      </motion.div>

      <Dialog open={!!adjusting} onOpenChange={(open) => !open && setAdjusting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Adjust balance</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {adjusting?.employee?.fullName} · {adjusting?.leaveCategory?.name}
          </p>
          <div className="space-y-2">
            <Label>Days (use negative to reduce)</Label>
            <Input
              type="number"
              step="0.5"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Reason</Label>
            <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdjusting(null)}>
              Cancel
            </Button>
            <Button onClick={saveAdjust} disabled={saving}>
              {saving ? "Saving…" : "Save adjustment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
