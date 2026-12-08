"use client"

import { useEffect, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { motion } from "framer-motion"
import { format } from "date-fns"
import { ArrowLeft, Loader2, Plus, Trash2, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { teachersApi } from "@/lib/api/teachers"
import {
  getCompensationHistory,
  getEmployeeCompensation,
  listSalaryComponents,
  upsertEmployeeCompensation,
} from "@/lib/api/payroll"
import { toast } from "@/components/ui/sonner"

type SalaryHead = { id: string; name: string; type: string; isActive?: boolean }

type Line = {
  salaryComponentId: string
  salaryComponentName: string
  type: string
  value: string
}

function parseAmount(value: string): number {
  if (!value.trim()) return 0
  const n = Number(value.replace(/,/g, ""))
  return Number.isFinite(n) ? n : 0
}

function amountInputValue(value: unknown): string {
  if (value == null || value === "") return ""
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : ""
  const raw = String(value).replace(/,/g, "").trim()
  if (!raw) return ""
  const n = Number(raw.replace(/[^\d.-]/g, ""))
  return Number.isFinite(n) ? String(n) : ""
}

type HistoryRow = {
  id: string
  effectiveFrom?: string
  effectiveDate?: string
  totalAmount?: number
  totalCompensation?: number
  components?: Array<{
    salaryComponentId?: string
    salaryComponentName?: string
    type?: string
    value?: number
  }>
  changedAt?: string
  createdAt?: string
}

export function CompensationFormPage({ employeeId }: { employeeId: string }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [staffName, setStaffName] = useState("")
  const [staffCode, setStaffCode] = useState("")
  const [heads, setHeads] = useState<SalaryHead[]>([])
  const [effectiveDate, setEffectiveDate] = useState(format(new Date(), "yyyy-MM-dd"))
  const [lines, setLines] = useState<Line[]>([])
  const [history, setHistory] = useState<HistoryRow[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [teacherRes, headsRes, currentRes, historyRes] = await Promise.all([
          teachersApi.getById(employeeId),
          listSalaryComponents(),
          getEmployeeCompensation(employeeId).catch(() => null),
          getCompensationHistory(employeeId).catch(() => null),
        ])
        if (cancelled) return
        const teacher = (teacherRes as { data?: { fullName?: string; employeeCode?: string } })?.data || teacherRes
        setStaffName((teacher as { fullName?: string })?.fullName || "Staff")
        setStaffCode((teacher as { employeeCode?: string })?.employeeCode || "")
        const headRows: SalaryHead[] = headsRes?.data || headsRes || []
        setHeads(Array.isArray(headRows) ? headRows : [])

        const current = currentRes?.data || currentRes
        if (current?.effectiveFrom) {
          setEffectiveDate(format(new Date(current.effectiveFrom), "yyyy-MM-dd"))
        }
        if (current?.components?.length) {
          setLines(
            current.components.map((row: {
              salaryComponentId?: string
              salaryComponent?: { id?: string; name?: string; type?: string }
              value?: number | string
              amount?: number | string
            }) => ({
              salaryComponentId: row.salaryComponentId || row.salaryComponent?.id || "",
              salaryComponentName: row.salaryComponent?.name || "",
              type: row.salaryComponent?.type || "",
              value: amountInputValue(row.value ?? row.amount),
            })),
          )
        }

        const hist = historyRes?.data || historyRes || []
        setHistory(Array.isArray(hist) ? hist : [])
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not load staff salary")
        router.push("/payroll/compensation")
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [employeeId])

  const MAX_AMOUNT = 9999999999.99

  const isDeduction = (type?: string, name?: string) => {
    if (String(type || "").toUpperCase().includes("DEDUCT")) return true
    return /\bpf\b|provident/i.test(String(name || ""))
  }

  const usedHeadIds = new Set(lines.map((line) => line.salaryComponentId).filter(Boolean))

  const updateLine = (index: number, field: keyof Line, value: string) => {
    setLines((current) => {
      const next = [...current]
      if (field === "salaryComponentId") {
        const head = heads.find((item) => item.id === value)
        next[index] = {
          ...next[index],
          salaryComponentId: String(value),
          salaryComponentName: head?.name || "",
          type: head?.type || "",
        }
      } else {
        next[index] = { ...next[index], [field]: value }
      }
      return next
    })
  }

  const earnings = lines.reduce((sum, line) => {
    const value = parseAmount(line.value)
    return isDeduction(line.type, line.salaryComponentName) ? sum : sum + value
  }, 0)
  const deductions = lines.reduce((sum, line) => {
    const value = parseAmount(line.value)
    return isDeduction(line.type, line.salaryComponentName) ? sum + value : sum
  }, 0)
  const net = earnings - deductions
  const total = earnings

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!effectiveDate) {
      toast.error("Effective date is required")
      return
    }
    const valid = lines
      .filter((line) => line.salaryComponentId)
      .map((line) => ({ salaryComponentId: line.salaryComponentId, value: parseAmount(line.value) }))
    if (!valid.length) {
      toast.error("Add at least one salary head")
      return
    }
    const uniqueHeads = new Set(valid.map((line) => line.salaryComponentId))
    if (uniqueHeads.size !== valid.length) {
      toast.error("This component is already on the package.")
      return
    }
    if (valid.some((line) => line.value < 0)) {
      toast.error("Amounts cannot be negative.")
      return
    }
    if (valid.some((line) => line.value > MAX_AMOUNT) || Math.abs(total) > MAX_AMOUNT) {
      toast.error("Amount is too large.")
      return
    }
    if (deductions > earnings) {
      toast.error("Deductions cannot be more than earnings.")
      return
    }
    const pfTooHigh = lines.some((line) => {
      const value = parseAmount(line.value)
      return isDeduction(line.type, line.salaryComponentName) && /\bpf\b|provident/i.test(line.salaryComponentName) && value > earnings
    })
    if (pfTooHigh) {
      toast.error("PF cannot be more than the earnings total.")
      return
    }
    setSaving(true)
    try {
      await upsertEmployeeCompensation(employeeId, { effectiveFrom: effectiveDate, components: valid })
      await queryClient.invalidateQueries({ queryKey: ["employee-compensations"] })
      await queryClient.refetchQueries({ queryKey: ["employee-compensations"], type: "all" })
      toast.success("Staff salary saved")
      router.push("/payroll/compensation")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save staff salary")
    } finally {
      setSaving(false)
    }
  }

  const headName = (id?: string, fallback?: string) =>
    fallback || heads.find((head) => head.id === id)?.name || "Head"

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Loading staff salary…
      </div>
    )
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push("/payroll/compensation")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Staff salary</h1>
          <p className="text-sm text-muted-foreground">
            {staffName}
            {staffCode ? ` · ${staffCode}` : ""} — set the monthly package used on the payroll run.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="grid gap-6 xl:grid-cols-[1.2fr_.8fr]">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle>Monthly package</CardTitle>
                <CardDescription>Add heads and amounts. This becomes Actual on the payroll run.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="effectiveDate">
                Effective from <span className="text-destructive">*</span>
              </Label>
              <Input id="effectiveDate" type="date" value={effectiveDate} onChange={(event) => setEffectiveDate(event.target.value)} />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-base">Salary heads</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLines((current) => [...current, { salaryComponentId: "", salaryComponentName: "", type: "", value: "" }])}
              >
                <Plus className="mr-1 h-4 w-4" />
                Add head
              </Button>
            </div>

            {lines.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">No heads yet. Add Basic, HRA, or a deduction.</p>
            )}

            <div className="space-y-3">
              {lines.map((line, index) => (
                <div key={`${line.salaryComponentId}-${index}`} className="flex items-end gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <Label className="text-xs">Head</Label>
                    <Select value={line.salaryComponentId} onValueChange={(value) => updateLine(index, "salaryComponentId", value)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select head" />
                      </SelectTrigger>
                      <SelectContent>
                        {heads
                          .filter((head) => head.isActive !== false)
                          .map((head) => (
                            <SelectItem
                              key={head.id}
                              value={head.id}
                              disabled={usedHeadIds.has(head.id) && head.id !== line.salaryComponentId}
                            >
                              {head.name} ({head.type})
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="w-32 space-y-1">
                    <Label className="text-xs">Amount</Label>
                    <Input
                      inputMode="decimal"
                      placeholder="0"
                      value={line.value}
                      onChange={(event) => {
                        const cleaned = event.target.value.replace(/,/g, "").replace(/[^\d.]/g, "")
                        if (cleaned !== "" && !/^\d*\.?\d{0,2}$/.test(cleaned)) return
                        const next = cleaned === "" || cleaned === "." ? 0 : Number(cleaned)
                        if (next < 0) {
                          toast.error("Amounts cannot be negative.")
                          updateLine(index, "value", "0")
                          return
                        }
                        if (next > MAX_AMOUNT) {
                          toast.error("Amount is too large.")
                          updateLine(index, "value", String(MAX_AMOUNT))
                          return
                        }
                        updateLine(index, "value", cleaned)
                      }}
                    />
                  </div>
                  <Button type="button" variant="ghost" size="icon" className="text-destructive" onClick={() => setLines((current) => current.filter((_, i) => i !== index))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="space-y-2 rounded-lg bg-muted/50 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Earnings</span>
                <span className="font-semibold">₹{earnings.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Deductions</span>
                <span className="font-semibold text-red-600">₹{deductions.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex items-center justify-between border-t pt-2">
                <span className="font-semibold">Salary</span>
                <span className="text-2xl font-bold text-emerald-600">₹{earnings.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Net (after deductions)</span>
                <span className={`font-medium ${net >= 0 ? "" : "text-red-600"}`}>₹{net.toLocaleString("en-IN")}</span>
              </div>
              {deductions > earnings && (
                <p className="text-xs text-destructive">Deductions cannot be more than earnings.</p>
              )}
            </div>
          </CardContent>
          <CardFooter className="justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => router.push("/payroll/compensation")}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || deductions > earnings}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save package
            </Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">History</CardTitle>
            <CardDescription>Previous saved packages for this staff member.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {history.length === 0 && <p className="text-sm text-muted-foreground">No earlier packages.</p>}
            {history.map((row) => {
              const when = row.effectiveFrom || row.effectiveDate
              const componentTotal = (row.components || []).reduce((sum, comp) => sum + (Number(comp.value) || 0), 0)
              const stored = Number(row.totalAmount ?? row.totalCompensation ?? 0)
              const amount = Number.isFinite(stored) && stored > 0 ? stored : componentTotal
              return (
                <div key={row.id} className="rounded-lg border p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{when ? format(new Date(when), "d MMM yyyy") : "—"}</span>
                    <span className="font-semibold text-emerald-600">₹{Number(amount).toLocaleString("en-IN")}</span>
                  </div>
                  <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                    {(row.components || []).map((comp, index) => (
                      <div key={`${row.id}-${index}`} className="flex justify-between gap-2">
                        <span>{headName(comp.salaryComponentId, comp.salaryComponentName)}</span>
                        <span>₹{Number(comp.value || 0).toLocaleString("en-IN")}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      </form>
    </motion.div>
  )
}
