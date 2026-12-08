"use client"

import { useMemo, useState, type ReactNode } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { format } from "date-fns"
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  WalletCards,
} from "lucide-react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { usePayrollInsights } from "@/hooks/use-payroll"
import { cn } from "@/lib/utils"

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
]

function money(n: number) {
  return n.toLocaleString("en-IN", { maximumFractionDigits: 0 })
}

function categoryLabel(type: string, category: string) {
  const map: Record<string, string> = {
    lop: "LOP / leave",
    penalty: "Penalty",
    festival: "Festival",
    incentive: "Incentive",
    other: "Other",
  }
  return `${type === "cut" ? "Cut" : "Bonus"} · ${map[category] || category}`
}

export default function PayrollInsightsPage() {
  const now = new Date()
  const [preset, setPreset] = useState("month")
  const [month, setMonth] = useState(String(now.getMonth() + 1))
  const [year, setYear] = useState(String(now.getFullYear()))

  const params = useMemo(() => {
    const next: Record<string, string> = { preset }
    if (preset === "custom") {
      next.month = month
      next.year = year
    }
    return next
  }, [preset, month, year])

  const { data, isLoading, isError } = usePayrollInsights(params)
  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i)

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <PageHeader
        title="Payroll insights"
        description="Package, cuts, bonuses, payable, and Salary ledger — staff payroll only."
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant={preset === "last_month" ? "default" : "outline"} onClick={() => setPreset("last_month")}>
          Last month
        </Button>
        <Button size="sm" variant={preset === "month" ? "default" : "outline"} onClick={() => setPreset("month")}>
          This month
        </Button>
        <Button size="sm" variant={preset === "year" ? "default" : "outline"} onClick={() => setPreset("year")}>
          This year
        </Button>
        <Button size="sm" variant={preset === "custom" ? "default" : "outline"} onClick={() => setPreset("custom")}>
          Pick month
        </Button>
        {preset === "custom" && (
          <>
            <Select value={month} onValueChange={setMonth}>
              <SelectTrigger className="h-8 w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MONTHS.map((label, index) => (
                  <SelectItem key={label} value={String(index + 1)}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={year} onValueChange={setYear}>
              <SelectTrigger className="h-8 w-[110px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {years.map((value) => (
                  <SelectItem key={value} value={String(value)}>
                    {value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Loading payroll insights…
        </div>
      )}

      {isError && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Could not load payroll insights.
          </CardContent>
        </Card>
      )}

      {data && (
        <>
          <p className="text-xs text-muted-foreground">{data.period.label}</p>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Kpi title="Package actual" value={`₹${money(data.kpis.actual)}`} hint={`${data.kpis.staffCount} staff in this run`} />
            <Kpi title="Cuts this period" value={`₹${money(data.kpis.cuts)}`} />
            <Kpi title="Bonuses this period" value={`₹${money(data.kpis.bonuses)}`} />
            <Kpi title="Payable" value={`₹${money(data.kpis.payable)}`} hint="Actual − cuts + bonuses" />
            <Kpi title="Posted to ledger" value={`₹${money(data.kpis.posted)}`} hint={data.openWork.batchStatus === "completed" ? "Batch submitted" : "Submit the run to post"} />
            <Kpi title="Still pending" value={`₹${money(data.kpis.pending)}`} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Link href="/payroll/processing">
              <WorkCard icon={Clock} title="Pending rows" value={`${data.openWork.pendingCount} of ${data.kpis.staffCount}`} tone="amber" />
            </Link>
            <Link href="/payroll/compensation">
              <WorkCard icon={AlertCircle} title="No package / ₹0" value={String(data.openWork.noPackageCount)} tone="rose" />
            </Link>
            <WorkCard
              icon={WalletCards}
              title="Batch status"
              value={data.openWork.batchStatus === "none" ? "No run yet" : data.openWork.batchStatus}
              tone="blue"
            />
            <WorkCard
              icon={CheckCircle2}
              title={`${data.openWork.prevLabel} posted`}
              value={`₹${money(data.openWork.prevPosted)}`}
              tone="green"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-5">
            <Card className="xl:col-span-3">
              <CardHeader>
                <CardTitle className="text-base">Package vs payable</CardTitle>
              </CardHeader>
              <CardContent className="h-[260px]">
                {data.trend.every((row) => row.actual === 0 && row.payable === 0) ? (
                  <p className="py-16 text-center text-sm text-muted-foreground">No payroll runs in the last 6 months.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.trend}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(value) => `₹${money(Number(value || 0))}`} />
                      <Area type="monotone" dataKey="actual" name="Package" stroke="#a78bfa" fill="#a78bfa33" />
                      <Area type="monotone" dataKey="payable" name="Payable" stroke="#10b981" fill="#10b98133" />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card className="xl:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Adjustments</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.adjustmentMix.length === 0 && (
                  <p className="text-sm text-muted-foreground">No cuts or bonuses in this period.</p>
                )}
                {data.adjustmentMix.map((row) => (
                  <div key={`${row.type}-${row.category}`} className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{categoryLabel(row.type, row.category)}</span>
                    <span className={cn("font-medium", row.type === "cut" ? "text-red-600" : "text-emerald-600")}>
                      {row.count} · ₹{money(row.amount)}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Cuts & bonuses</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/payroll/processing">Open run</Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.adjustments.length === 0 && <p className="text-sm text-muted-foreground">None this period.</p>}
                {data.adjustments.map((row) => (
                  <div key={row.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                    <div>
                      <p className="font-medium">{row.employeeName}</p>
                      <p className="text-xs text-muted-foreground">{row.reason}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={row.type === "cut" ? "border-transparent bg-red-100 text-red-800" : "border-transparent bg-emerald-100 text-emerald-800"}>
                        {row.type}
                      </Badge>
                      <p className={cn("font-semibold", row.type === "cut" ? "text-red-600" : "text-emerald-600")}>
                        {row.type === "cut" ? "−" : "+"}₹{money(row.amount)}
                      </p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Unpaid / needs package</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/payroll/compensation">Staff salary</Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.pendingStaff.length === 0 && (
                  <p className="text-sm text-muted-foreground">No pending rows in this period.</p>
                )}
                {data.pendingStaff.map((row) => (
                  <div key={row.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                    <div>
                      <p className="font-medium">{row.employeeName}</p>
                      <p className="text-xs text-muted-foreground">
                        {row.employeeCode || "No code"} · {row.actual <= 0 ? "₹0 package" : row.status}
                      </p>
                    </div>
                    <p className="font-semibold">₹{money(row.payable)}</p>
                  </div>
                ))}

                {data.salaryHeads.length > 0 && (
                  <div className="space-y-2 border-t pt-3">
                    <p className="text-sm font-medium">Cost by salary head</p>
                    {data.salaryHeads.map((head) => (
                      <div key={head.id} className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">
                          {head.name}
                          {String(head.type).toUpperCase().includes("DEDUCT") ? " (deduction)" : ""}
                        </span>
                        <span className="font-medium">₹{money(head.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Salary ledger posts</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/accounts">Ledger</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.recentLedger.length === 0 && (
                <p className="text-sm text-muted-foreground">No Salary posts yet. Submit a completed run to post.</p>
              )}
              {data.recentLedger.map((row) => (
                <div key={row.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                  <div>
                    <p className="font-medium">{row.description || "Salary payment"}</p>
                    <p className="text-xs text-muted-foreground">{row.date ? format(new Date(row.date), "d MMM yyyy") : ""}</p>
                  </div>
                  <p className="font-semibold text-emerald-600">₹{money(row.amount)}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </motion.div>
  )
}

function Kpi({ title, value, hint }: { title: string; value: string; hint?: ReactNode }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <p className="text-xs text-muted-foreground">{title}</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
        {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  )
}

function WorkCard({
  icon: Icon,
  title,
  value,
  tone,
}: {
  icon: typeof Clock
  title: string
  value: string
  tone: "amber" | "rose" | "blue" | "green"
}) {
  const tones = {
    amber: "from-amber-500/15 to-orange-500/10 text-amber-700 dark:text-amber-400",
    rose: "from-rose-500/15 to-pink-500/10 text-rose-700 dark:text-rose-400",
    blue: "from-blue-500/15 to-sky-500/10 text-blue-700 dark:text-blue-400",
    green: "from-emerald-500/15 to-teal-500/10 text-emerald-700 dark:text-emerald-400",
  }
  return (
    <Card className="h-full transition-colors hover:bg-accent/40">
      <CardContent className="flex items-center gap-3 pt-5">
        <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br", tones[tone])}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{title}</p>
          <p className="text-sm font-semibold capitalize">{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}
