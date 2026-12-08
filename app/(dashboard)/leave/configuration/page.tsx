"use client"

import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { toast } from "@/components/ui/sonner"
import * as leaveApi from "@/lib/api/leave"

const DAYS = [
  { key: "Monday", label: "Monday" },
  { key: "Tuesday", label: "Tuesday" },
  { key: "Wednesday", label: "Wednesday" },
  { key: "Thursday", label: "Thursday" },
  { key: "Friday", label: "Friday" },
  { key: "Saturday", label: "Saturday" },
  { key: "Sunday", label: "Sunday" },
]

const DAY_LOOKUP: Record<string, string> = Object.fromEntries(
  DAYS.map((day) => [day.key.toLowerCase(), day.key]),
)

function normalizeWorkingDays(days?: string[]) {
  if (!Array.isArray(days)) return ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of days) {
    const mapped = DAY_LOOKUP[String(raw || "").trim().toLowerCase()]
    if (!mapped || seen.has(mapped)) continue
    seen.add(mapped)
    out.push(mapped)
  }
  return out
}

export default function LeaveConfigurationPage() {
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    workingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as string[],
    allowSaturdayHalfDay: false,
    allowLeaveWithoutApproval: false,
    enableLowBalanceAlert: false,
    lowBalanceAlertThreshold: "",
  })

  const fetchConfig = async () => {
    setLoading(true)
    try {
      const data = await leaveApi.getTenantLeaveConfig()
      setForm({
        workingDays: normalizeWorkingDays(data.workingDays),
        allowSaturdayHalfDay: data.allowSaturdayHalfDay ?? false,
        allowLeaveWithoutApproval: data.allowLeaveWithoutApproval ?? false,
        enableLowBalanceAlert: data.enableLowBalanceAlert ?? false,
        lowBalanceAlertThreshold: data.lowBalanceAlertThreshold?.toString() || "",
      })
    } catch (e: any) {
      toast.error(e?.message || "Failed to load configuration")
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchConfig()
  }, [])

  const toggleDay = (day: string) => {
    setForm((prev) => ({
      ...prev,
      workingDays: prev.workingDays.includes(day)
        ? prev.workingDays.filter((d) => d !== day)
        : [...prev.workingDays, day],
    }))
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await leaveApi.updateTenantLeaveConfig({
        workingDays: normalizeWorkingDays(form.workingDays),
        allowSaturdayHalfDay: form.allowSaturdayHalfDay,
        allowLeaveWithoutApproval: form.allowLeaveWithoutApproval,
        enableLowBalanceAlert: form.enableLowBalanceAlert,
        lowBalanceAlertThreshold: form.lowBalanceAlertThreshold
          ? Number(form.lowBalanceAlertThreshold)
          : null,
      })
      toast.success("Configuration saved")
    } catch (err: any) {
      toast.error(err?.message || "Failed to save configuration")
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Leave", href: "/leave" },
          { label: "Configuration" },
        ]}
      />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6 max-w-2xl"
      >
        <PageHeader
          title="Leave Configuration"
          description="Working days and school-wide leave policy settings"
        >
          <Button onClick={handleSave} disabled={saving || loading}>
            {saving ? "Saving..." : "Save configuration"}
          </Button>
        </PageHeader>

        {loading ? (
          <p className="text-sm text-muted-foreground py-8">Loading configuration...</p>
        ) : (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Working days</CardTitle>
                <CardDescription>
                  Select which days of the week count as working days for leave calculation
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-4">
                  {DAYS.map((day) => (
                    <label key={day.key} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={form.workingDays.includes(day.key)}
                        onCheckedChange={() => toggleDay(day.key)}
                      />
                      {day.label}
                    </label>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Leave settings</CardTitle>
                <CardDescription>Optional policy toggles for this school</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <Checkbox
                    checked={form.allowSaturdayHalfDay}
                    onCheckedChange={(v) =>
                      setForm({ ...form, allowSaturdayHalfDay: v === true })
                    }
                  />
                  Allow Saturday half day
                </label>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <Checkbox
                    checked={form.allowLeaveWithoutApproval}
                    onCheckedChange={(v) =>
                      setForm({ ...form, allowLeaveWithoutApproval: v === true })
                    }
                  />
                  Allow leave without approval
                </label>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Low balance alerts</CardTitle>
                <CardDescription>
                  Notify when staff leave balance falls below a threshold
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <Checkbox
                    checked={form.enableLowBalanceAlert}
                    onCheckedChange={(v) =>
                      setForm({ ...form, enableLowBalanceAlert: v === true })
                    }
                  />
                  Enable low balance alerts
                </label>
                {form.enableLowBalanceAlert && (
                  <div className="space-y-2 max-w-xs">
                    <Label htmlFor="threshold">Alert threshold (days)</Label>
                    <Input
                      id="threshold"
                      type="number"
                      value={form.lowBalanceAlertThreshold}
                      onChange={(e) =>
                        setForm({ ...form, lowBalanceAlertThreshold: e.target.value })
                      }
                      placeholder="e.g. 3"
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </motion.div>
    </>
  )
}
