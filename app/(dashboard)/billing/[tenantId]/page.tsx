"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { motion } from "framer-motion"
import { ArrowLeft, Building2, Loader2, MessageSquare, Wallet } from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { RecordPaymentDialog } from "@/components/billing/record-payment-dialog"
import { useTenantBilling, useUpdateTenantBilling } from "@/hooks/use-billing"
import type { BillingInstallmentPlan, BillingOveragePolicy } from "@/lib/api/billing"
import { defaultsForPlan } from "@/lib/billing/plan-defaults"
import { cn } from "@/lib/utils"

const planColors: Record<string, string> = {
  free: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  starter: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
  growth: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
  enterprise: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300",
}

const statusColors: Record<string, string> = {
  paid: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
  partial: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-300",
  overdue: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
  pending: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
}

function rupees(n: number) {
  return `₹${Number(n || 0).toLocaleString("en-IN")}`
}

function isoDate(value?: string) {
  if (!value) return ""
  return new Date(value).toISOString().slice(0, 10)
}

function prettyDate(value?: string) {
  if (!value) return "—"
  return new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
}

export default function TenantBillingPage() {
  const params = useParams()
  const tenantId = params.tenantId as string
  const { data, isLoading, isError } = useTenantBilling(tenantId)
  const updateBilling = useUpdateTenantBilling(tenantId)
  const [payOpen, setPayOpen] = useState(false)

  const [plan, setPlan] = useState("growth")
  const [annualAmount, setAnnualAmount] = useState("0")
  const [periodStart, setPeriodStart] = useState("")
  const [periodEnd, setPeriodEnd] = useState("")
  const [installmentPlan, setInstallmentPlan] = useState<BillingInstallmentPlan>("two")
  const [smsLimit, setSmsLimit] = useState("5000")
  const [waLimit, setWaLimit] = useState("5000")
  const [overagePolicy, setOveragePolicy] = useState<BillingOveragePolicy>("block")

  useEffect(() => {
    if (!data) return
    setPlan(data.tenant.plan)
    setAnnualAmount(String(data.profile.annualAmount))
    setPeriodStart(isoDate(data.profile.periodStart))
    setPeriodEnd(isoDate(data.profile.periodEnd))
    setInstallmentPlan(data.profile.installmentPlan)
    setSmsLimit(String(data.profile.smsMonthlyLimit))
    setWaLimit(String(data.profile.whatsappMonthlyLimit))
    setOveragePolicy(data.profile.overagePolicy)
  }, [data])

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Breadcrumbs items={[{ label: "Billing", href: "/billing" }, { label: "School" }]} />
        <div className="flex min-h-[400px] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    )
  }

  if (isError || !data) {
    return (
      <div className="space-y-6">
        <Breadcrumbs items={[{ label: "Billing", href: "/billing" }, { label: "School" }]} />
        <div className="flex min-h-[400px] flex-col items-center justify-center gap-3">
          <p className="text-muted-foreground">Could not load billing for this school.</p>
          <Button variant="outline" asChild>
            <Link href="/billing">Back to Billing</Link>
          </Button>
        </div>
      </div>
    )
  }

  const applyPlan = (next: string) => {
    setPlan(next)
    const defaults = defaultsForPlan(next)
    setAnnualAmount(String(defaults.annualAmount))
    setInstallmentPlan(defaults.installmentPlan)
    setSmsLimit(String(defaults.smsMonthlyLimit))
    setWaLimit(String(defaults.whatsappMonthlyLimit))
  }

  const save = () => {
    updateBilling.mutate({
      plan,
      annualAmount: Number(annualAmount),
      periodStart,
      periodEnd,
      installmentPlan,
      smsMonthlyLimit: Number(smsLimit),
      whatsappMonthlyLimit: Number(waLimit),
      overagePolicy,
    })
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <Breadcrumbs items={[{ label: "Billing", href: "/billing" }, { label: data.tenant.schoolName }]} />
      <PageHeader
        title={data.tenant.schoolName}
        description={`${data.tenant.city || "School"} · ${prettyDate(data.profile.periodStart)} – ${prettyDate(data.profile.periodEnd)}`}
      >
        <Button variant="outline" asChild>
          <Link href="/billing">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href={`/tenants/${tenantId}`}>View tenant</Link>
        </Button>
        <Button variant="outline" onClick={save} disabled={updateBilling.isPending}>
          {updateBilling.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save
        </Button>
        <Button onClick={() => setPayOpen(true)}>Record payment</Button>
      </PageHeader>

      <Card>
        <CardContent className="flex items-start gap-4 pt-6">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            {data.tenant.logo ? (
              <img src={data.tenant.logo} alt={data.tenant.schoolName} className="h-14 w-14 rounded-lg object-cover" />
            ) : (
              <Building2 className="h-7 w-7 text-primary" />
            )}
          </div>
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className={cn("capitalize", planColors[data.tenant.plan] || planColors.free)}>
                {data.tenant.plan}
              </Badge>
              <Badge
                variant="secondary"
                className={cn("capitalize", statusColors[data.profile.subscriptionStatus] || statusColors.pending)}
              >
                {data.profile.subscriptionStatus}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Annual licence {rupees(data.profile.annualAmount)} · SMS and WhatsApp limits are included in this subscription.
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Contract value" value={rupees(data.profile.annualAmount)} hint={`per year · ${data.tenant.plan}`} />
        <Stat
          label="Received"
          value={rupees(data.profile.paid)}
          hint={`${data.profile.annualAmount ? Math.round((data.profile.paid / data.profile.annualAmount) * 100) : 0}% of contract`}
        />
        <Stat
          label="Outstanding"
          value={rupees(data.profile.due)}
          hint={data.profile.subscriptionStatus}
          danger={data.profile.due > 0}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wallet className="h-4 w-4 text-muted-foreground" />
              Subscription contract
            </CardTitle>
            <CardDescription>The school’s EduX licence for this year — not the SMS / WhatsApp meter.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Plan">
              <Select value={plan} onValueChange={applyPlan}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="free">Free</SelectItem>
                  <SelectItem value="starter">Starter</SelectItem>
                  <SelectItem value="growth">Growth</SelectItem>
                  <SelectItem value="enterprise">Enterprise</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Annual amount (₹)">
              <Input type="number" min={0} value={annualAmount} onChange={(e) => setAnnualAmount(e.target.value)} />
            </Field>
            <Field label="Starts">
              <Input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} />
            </Field>
            <Field label="Ends">
              <Input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} />
            </Field>
            <Field label="How they pay">
              <Select value={installmentPlan} onValueChange={(v) => setInstallmentPlan(v as BillingInstallmentPlan)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="upfront">Full amount up front</SelectItem>
                  <SelectItem value="two">2 installments</SelectItem>
                  <SelectItem value="quarterly">4 quarterly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <p className="self-end text-xs text-muted-foreground sm:col-span-1">
              Changing plan fills default amount and message limits. You can still edit them before saving.
            </p>
          </CardContent>
          {data.profile.scheduleLocked && (
            <CardFooter className="border-t">
              <p className="text-xs text-muted-foreground">
                Payments already exist, so the installment schedule will not be rebuilt. Record remaining amounts against the current installments.
              </p>
            </CardFooter>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Installments & payments</CardTitle>
            <CardDescription>Record UPI / NEFT / cash against the next open installment.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.installments.map((row) => (
              <div key={row.id} className="flex items-center justify-between gap-3 border-b pb-3 last:border-0 last:pb-0">
                <div>
                  <p className="text-sm font-medium">
                    #{row.sequence} · {prettyDate(row.dueDate)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {rupees(row.paid)} of {rupees(row.amount)}
                    {row.payments[0]?.reference ? ` · ${row.payments[0].reference}` : ""}
                  </p>
                </div>
                <Badge variant="secondary" className={cn("capitalize", statusColors[row.status])}>
                  {row.status}
                </Badge>
              </div>
            ))}
            <div className="flex items-center justify-between border-t pt-3 text-sm font-semibold">
              <span>Year to date</span>
              <span>
                {rupees(data.profile.paid)} / {rupees(data.profile.annualAmount)}
              </span>
            </div>
          </CardContent>
          <CardFooter className="border-t">
            <Button onClick={() => setPayOpen(true)}>Record payment</Button>
          </CardFooter>
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat
          label="SMS this month"
          value={`${data.messaging.smsUsed.toLocaleString("en-IN")} / ${data.messaging.smsLimit.toLocaleString("en-IN")}`}
          hint={`${data.messaging.smsRemaining.toLocaleString("en-IN")} left`}
        />
        <Stat
          label="WhatsApp this month"
          value={`${data.messaging.whatsappUsed.toLocaleString("en-IN")} / ${data.messaging.whatsappLimit.toLocaleString("en-IN")}`}
          hint={`${data.messaging.whatsappRemaining.toLocaleString("en-IN")} left`}
        />
        <Stat
          label="When cap is hit"
          value={data.messaging.overagePolicy === "block" ? "Block sending" : "Allow overage"}
          hint="Included in this subscription"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
            Messaging limits
          </CardTitle>
          <CardDescription>
            These monthly counts come with the annual licence. Raising them does not change the ₹ contract unless you edit it above.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="When monthly cap is hit">
            <Select value={overagePolicy} onValueChange={(v) => setOveragePolicy(v as BillingOveragePolicy)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="block">Block sending</SelectItem>
                <SelectItem value="allow">Allow and bill overage</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="SMS included / month">
            <Input type="number" min={0} value={smsLimit} onChange={(e) => setSmsLimit(e.target.value)} />
          </Field>
          <Field label="WhatsApp included / month">
            <Input type="number" min={0} value={waLimit} onChange={(e) => setWaLimit(e.target.value)} />
          </Field>
        </CardContent>
        <CardFooter className="border-t">
          <Button variant="outline" onClick={save} disabled={updateBilling.isPending}>
            {updateBilling.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save limits
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Payment history</CardTitle>
          <CardDescription>Manual receipts recorded against this subscription year.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {(data.payments || []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
          ) : (
            (data.payments || []).map((payment) => (
              <div key={payment.id} className="flex items-center justify-between gap-3 border-b pb-3 last:border-0 last:pb-0">
                <div>
                  <p className="text-sm font-medium">
                    {rupees(payment.amount)} · {prettyDate(payment.paidAt)}
                  </p>
                  <p className="text-xs capitalize text-muted-foreground">
                    Installment #{payment.installmentSequence} · {payment.method}
                    {payment.reference ? ` · ${payment.reference}` : ""}
                  </p>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <RecordPaymentDialog
        open={payOpen}
        onOpenChange={setPayOpen}
        tenantId={tenantId}
        installments={data.installments}
      />
    </motion.div>
  )
}

function Stat({ label, value, hint, danger }: { label: string; value: string; hint: string; danger?: boolean }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={cn("mt-1 text-2xl font-semibold tracking-tight", danger && "text-destructive")}>{value}</p>
        <p className="mt-1 text-xs capitalize text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  )
}
