"use client"

import { useEffect, useMemo, useState } from "react"
import { Loader2, MinusCircle, PlusCircle, Trash2 } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { setPayrollAdjustments } from "@/lib/api/payroll"
import { toast } from "@/components/ui/sonner"

export type PayrollAdjustmentDraft = {
  type: "cut" | "bonus"
  category: string
  amount: number
  reason: string
}

const CUT_CATEGORIES = [
  { value: "lop", label: "Loss of pay / leave" },
  { value: "penalty", label: "Penalty" },
  { value: "other", label: "Other cut" },
]

const BONUS_CATEGORIES = [
  { value: "festival", label: "Festival / festival bonus" },
  { value: "incentive", label: "Incentive" },
  { value: "other", label: "Other bonus" },
]

function money(n: number) {
  return n.toLocaleString("en-IN", { maximumFractionDigits: 0 })
}

export function AdjustPayrollDialog({
  open,
  onOpenChange,
  record,
  locked,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  record: {
    id: string
    employeeName?: string
    actualSalary: number
    adjustments?: PayrollAdjustmentDraft[]
  } | null
  locked?: boolean
  onSaved: () => void
}) {
  const [rows, setRows] = useState<PayrollAdjustmentDraft[]>([])
  const [type, setType] = useState<"cut" | "bonus">("cut")
  const [category, setCategory] = useState("other")
  const [amount, setAmount] = useState("")
  const [reason, setReason] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open || !record) return
    setRows(
      (record.adjustments || []).map((row) => ({
        type: row.type === "bonus" ? "bonus" : "cut",
        category: row.category || "other",
        amount: Number(row.amount) || 0,
        reason: row.reason || "",
      })),
    )
    setType("cut")
    setCategory("other")
    setAmount("")
    setReason("")
  }, [open, record])

  const categories = type === "cut" ? CUT_CATEGORIES : BONUS_CATEGORIES
  const cutTotal = rows.filter((row) => row.type === "cut").reduce((sum, row) => sum + Number(row.amount || 0), 0)
  const bonusTotal = rows.filter((row) => row.type === "bonus").reduce((sum, row) => sum + Number(row.amount || 0), 0)
  const payable = Math.max(0, Number(record?.actualSalary || 0) - cutTotal + bonusTotal)

  const addRow = () => {
    const value = Number(amount)
    if (!Number.isFinite(value) || value <= 0) {
      toast.error("Enter an amount greater than zero.")
      return
    }
    if (!reason.trim()) {
      toast.error("Add a reason for the principal / office.")
      return
    }
    setRows((current) => [...current, { type, category, amount: value, reason: reason.trim() }])
    setAmount("")
    setReason("")
  }

  const save = async () => {
    if (!record) return
    setSaving(true)
    try {
      await setPayrollAdjustments(record.id, rows)
      toast.success("Cuts and bonuses saved. Payable updated.")
      onSaved()
      onOpenChange(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save adjustments")
    } finally {
      setSaving(false)
    }
  }

  const categoryLabel = useMemo(() => {
    return [...CUT_CATEGORIES, ...BONUS_CATEGORIES].reduce<Record<string, string>>((map, item) => {
      map[item.value] = item.label
      return map
    }, {})
  }, [])

  if (!record) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Cut or bonus — {record.employeeName || "Employee"}</DialogTitle>
          <DialogDescription>
            Actual package stays ₹{money(Number(record.actualSalary || 0))}. Cuts reduce this month’s pay; bonuses add extra.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 rounded-lg border p-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Cuts</p>
              <p className="font-semibold text-red-600">−₹{money(cutTotal)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Bonus</p>
              <p className="font-semibold text-emerald-600">+₹{money(bonusTotal)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Payable</p>
              <p className="font-semibold">₹{money(payable)}</p>
            </div>
          </div>

          <div className="space-y-2">
            {rows.length === 0 && <p className="text-sm text-muted-foreground">No cuts or bonuses yet. This month equals the package.</p>}
            {rows.map((row, index) => (
              <div key={`${row.type}-${index}`} className="flex items-start justify-between gap-3 rounded-lg border px-3 py-2 text-sm">
                <div>
                  <p className={row.type === "cut" ? "font-medium text-red-700 dark:text-red-400" : "font-medium text-emerald-700 dark:text-emerald-400"}>
                    {row.type === "cut" ? "Cut" : "Bonus"} · ₹{money(row.amount)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {categoryLabel[row.category] || row.category} · {row.reason}
                  </p>
                </div>
                {!locked && (
                  <Button variant="ghost" size="icon" onClick={() => setRows((current) => current.filter((_, i) => i !== index))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>

          {!locked && (
            <div className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Type</Label>
                <Select
                  value={type}
                  onValueChange={(value) => {
                    setType(value as "cut" | "bonus")
                    setCategory("other")
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cut">Cut (reduce pay)</SelectItem>
                    <SelectItem value="bonus">Bonus (add extra)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Amount</Label>
                <Input type="number" min={0} value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0" />
              </div>
              <div className="space-y-1">
                <Label>Reason</Label>
                <Input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Why this month" />
              </div>
              <div className="sm:col-span-2">
                <Button type="button" variant="outline" size="sm" onClick={addRow}>
                  {type === "cut" ? <MinusCircle className="mr-2 h-4 w-4" /> : <PlusCircle className="mr-2 h-4 w-4" />}
                  Add {type}
                </Button>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
            {!locked && (
              <Button onClick={save} disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save adjustments
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
