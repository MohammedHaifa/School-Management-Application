"use client"

import { useEffect, useMemo, useState } from "react"
import { motion } from "framer-motion"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { toast } from "@/components/ui/sonner"
import * as leaveApi from "@/lib/api/leave"
import type { LeaveRequest } from "@/lib/api/leave"

function monthRange(isoMonth: string) {
  const [y, m] = isoMonth.split("-").map(Number)
  const start = `${isoMonth}-01`
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const end = `${isoMonth}-${String(last).padStart(2, "0")}`
  return { start, end }
}

export default function LeaveCalendarPage() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [rows, setRows] = useState<LeaveRequest[]>([])
  const [loading, setLoading] = useState(false)

  const { start, end } = useMemo(() => monthRange(month), [month])

  useEffect(() => {
    setLoading(true)
    leaveApi
      .getLeaveCalendar(start, end)
      .then(setRows)
      .catch((e: Error) => toast.error(e.message || "Failed to load calendar"))
      .finally(() => setLoading(false))
  }, [start, end])

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Leave", href: "/leave" },
          { label: "Calendar" },
        ]}
      />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Leave calendar"
          description="Approved and pending leave in the selected month"
        />
        <div className="space-y-2 max-w-xs">
          <Label>Month</Label>
          <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : rows.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No leave in this month.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {rows.map((row) => (
              <Card key={row.id}>
                <CardContent className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">
                      {row.employee?.fullName ||
                        (row.student
                          ? `${row.student.firstName} ${row.student.lastName}`.trim()
                          : "Applicant")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {String(row.startDate).slice(0, 10)} – {String(row.endDate).slice(0, 10)} ·{" "}
                      {row.leaveCategory?.name}
                    </p>
                  </div>
                  <Badge variant="secondary" className="capitalize">
                    {row.status.replace(/_/g, " ")}
                  </Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </motion.div>
    </>
  )
}
