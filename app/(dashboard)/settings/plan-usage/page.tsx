"use client"

import Link from "next/link"
import { MessageSquare, Wallet } from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { usePlanUsage } from "@/hooks/use-plan-usage"
import { cn } from "@/lib/utils"

const statusColors: Record<string, string> = {
  paid: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
  partial: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-300",
  overdue: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
  pending: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
}

const planLabels: Record<string, string> = {
  upfront: "One payment",
  two: "Two installments",
  quarterly: "Quarterly",
  monthly: "Monthly",
}

function rupees(n: number) {
  return `₹${Number(n || 0).toLocaleString("en-IN")}`
}

function prettyDate(value?: string) {
  if (!value) return "—"
  return new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
}

function UsageBar({ used, limit }: { used: number; limit: number }) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0
  return (
    <div className="space-y-2">
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            "h-full rounded-full",
            pct >= 100 ? "bg-destructive" : pct >= 85 ? "bg-amber-500" : "bg-primary",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-sm tabular-nums">
        {used.toLocaleString("en-IN")} / {limit.toLocaleString("en-IN")}
        {pct >= 100 ? " · limit reached" : ""}
      </p>
    </div>
  )
}

export default function PlanUsagePage() {
  const { data, isLoading, isError, error } = usePlanUsage()

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: "System Grouping", href: "/settings" }, { label: "Plan & usage" }]} />
      <PageHeader
        title="Plan & usage"
        description="Your EduX subscription, payments, and this month’s SMS and WhatsApp usage."
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading plan and usage…</p>
      ) : isError || !data ? (
        <Card>
          <CardHeader>
            <CardTitle>Could not load plan</CardTitle>
            <CardDescription>{error instanceof Error ? error.message : "Try again, or contact EduX."}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" asChild>
              <Link href="/settings">Back to settings</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat
              label="Plan"
              value={data.tenant.plan}
              hint={`${prettyDate(data.subscription.periodStart)} – ${prettyDate(data.subscription.periodEnd)}`}
            />
            <Stat
              label="Paid this year"
              value={`${rupees(data.subscription.paid)} / ${rupees(data.subscription.annualAmount)}`}
              hint={`${rupees(data.subscription.due)} still due`}
            />
            <div className="rounded-xl border bg-card p-5">
              <p className="text-xs text-muted-foreground">Subscription status</p>
              <Badge variant="secondary" className={cn("mt-2 capitalize", statusColors[data.subscription.status])}>
                {data.subscription.status}
              </Badge>
              <p className="mt-2 text-xs text-muted-foreground">
                {planLabels[data.subscription.installmentPlan] || data.subscription.installmentPlan}
              </p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MessageSquare className="h-4 w-4 text-muted-foreground" />
                  Messaging · {data.messaging.periodLabel}
                </CardTitle>
                <CardDescription>
                  Included with your licence.{" "}
                  {data.messaging.overagePolicy === "block"
                    ? "Sending stops when a cap is reached."
                    : "EduX may bill extra if a cap is exceeded."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div>
                  <p className="mb-2 text-sm font-medium">SMS</p>
                  <UsageBar used={data.messaging.smsUsed} limit={data.messaging.smsLimit} />
                  <p className="mt-1 text-xs text-muted-foreground">
                    {data.messaging.smsRemaining.toLocaleString("en-IN")} left this month
                  </p>
                </div>
                <div>
                  <p className="mb-2 text-sm font-medium">WhatsApp</p>
                  <UsageBar used={data.messaging.whatsappUsed} limit={data.messaging.whatsappLimit} />
                  <p className="mt-1 text-xs text-muted-foreground">
                    {data.messaging.whatsappRemaining.toLocaleString("en-IN")} left this month
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Wallet className="h-4 w-4 text-muted-foreground" />
                  Installments
                </CardTitle>
                <CardDescription>Read-only. EduX records payments against these dates.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.installments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No installment schedule yet.</p>
                ) : (
                  data.installments.map((row) => (
                    <div key={row.sequence} className="flex items-center justify-between gap-3 border-b pb-3 last:border-0 last:pb-0">
                      <div>
                        <p className="text-sm font-medium">
                          #{row.sequence} · {prettyDate(row.dueDate)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {rupees(row.paid)} of {rupees(row.amount)}
                        </p>
                      </div>
                      <Badge variant="secondary" className={cn("capitalize", statusColors[row.status])}>
                        {row.status}
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          <p className="text-sm text-muted-foreground">
            To change the plan, included SMS/WhatsApp, or record a payment, contact EduX.
          </p>
        </>
      )}
    </div>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold capitalize tracking-tight">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  )
}
