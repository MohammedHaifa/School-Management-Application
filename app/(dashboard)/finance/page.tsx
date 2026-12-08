"use client"

import Link from "next/link"
import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { motion } from "framer-motion"
import { BadgeIndianRupee, BookOpenCheck, ChartColumn, CircleAlert, CreditCard, Landmark, Loader2, ReceiptText, Tags, Undo2, Wallet } from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { PageHeader } from "@/components/shared/page-header"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { InsightBars, InsightDonut, InsightPanel, InsightProgress, Metric } from "@/components/dashboard/insight-charts"
import { useExactPermission } from "@/hooks/use-permission"
import { feesApi, type FeeInsights } from "@/lib/api/fees"
import { accountStatementsApi } from "@/lib/api/accounts"

const financeModules = [
  { title: "Fee Insights", description: "Review expected fees, collections, and follow-up activity.", href: "/fee-insights", icon: ChartColumn, tone: "from-blue-500 to-indigo-500", tint: "bg-blue-500/10 text-blue-600 dark:text-blue-400", permission: "fees" },
  { title: "Fee Heads", description: "Set up the fee categories used across the school.", href: "/fee-heads", icon: Tags, tone: "from-violet-500 to-purple-500", tint: "bg-violet-500/10 text-violet-600 dark:text-violet-400", permission: "fees" },
  { title: "Section Fees", description: "Assign structured fee plans to each class and section.", href: "/section-fees", icon: ReceiptText, tone: "from-amber-500 to-orange-500", tint: "bg-amber-500/10 text-amber-600 dark:text-amber-400", permission: "fees" },
  { title: "Student Fees", description: "View fee plans, concessions, and student balances.", href: "/student-fees", icon: BadgeIndianRupee, tone: "from-emerald-500 to-teal-500", tint: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", permission: "fees" },
  { title: "Fee Dues", description: "Identify overdue balances and follow up efficiently.", href: "/fee-dues", icon: CircleAlert, tone: "from-rose-500 to-pink-500", tint: "bg-rose-500/10 text-rose-600 dark:text-rose-400", permission: "fees" },
  { title: "Collect Fees", description: "Record payments and issue receipts at the counter.", href: "/fee-payments", icon: CreditCard, tone: "from-cyan-500 to-sky-500", tint: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400", permission: "fees" },
  { title: "Refunds", description: "Manage fee refunds and maintain a clear audit trail.", href: "/fee-refunds", icon: Undo2, tone: "from-fuchsia-500 to-pink-500", tint: "bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400", permission: "fees" },
  { title: "Pocket Money", description: "Track student wallet balances and transactions.", href: "/pocket-money", icon: Wallet, tone: "from-indigo-500 to-violet-500", tint: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400", permission: "fees" },
  { title: "Ledger", description: "Review financial entries and reconciliation records.", href: "/accounts", icon: BookOpenCheck, tone: "from-slate-500 to-slate-700", tint: "bg-slate-500/10 text-slate-600 dark:text-slate-400", permission: "ledger" },
]

function money(value: number) {
  return value.toLocaleString("en-IN", { maximumFractionDigits: 2 })
}

function monthToDate() {
  const now = new Date()
  const pad = (part: number) => String(part).padStart(2, "0")
  const iso = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return {
    from: iso(new Date(now.getFullYear(), now.getMonth(), 1)),
    to: iso(now),
  }
}

export default function FinancePage() {
  const canFees = useExactPermission("student-fees:read")
  const canLedger = useExactPermission("accounts:read")
  const range = useMemo(() => monthToDate(), [])
  const fees = useQuery({
    queryKey: ["fee-insights", { preset: "month" }],
    queryFn: async () => (await feesApi.getInsights({ preset: "month" })).data,
    enabled: canFees,
  })
  const books = useQuery({
    queryKey: ["accounts-statements", "finance-home", range],
    queryFn: async () => (await accountStatementsApi.get(range)).data,
    enabled: canLedger,
  })

  const loading = (canFees && fees.isLoading) || (canLedger && books.isLoading)
  const feesFailed = canFees && fees.isError
  const booksFailed = canLedger && books.isError
  const insights = fees.data as FeeInsights | undefined
  const income = books.data?.income.incomeTotal ?? 0
  const expense = books.data?.income.expenseTotal ?? 0
  const surplus = books.data?.income.surplus ?? 0
  const collected = insights?.kpis.collected ?? 0
  const outstanding = insights?.kpis.outstanding ?? 0
  const terms = (insights?.terms ?? []).filter((term) => term.expected > 0 || term.collected > 0)
  const trend = (insights?.trend ?? []).filter((row) => row.expected > 0 || row.collected > 0)

  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="w-full min-w-0 space-y-6">
      <Breadcrumbs items={[{ label: "Finance" }]} />
      <PageHeader title="Finance" description="This month's fees, income, expense, and balance for this school." />

      {loading && (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Loading finance figures…
        </div>
      )}

      {!loading && (feesFailed || booksFailed) && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">Could not load finance figures.</CardContent>
        </Card>
      )}

      {!loading && !feesFailed && !booksFailed && (
        <section className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {canFees && (
              <>
                <Metric label="Expected this month" value={`₹${money(insights?.kpis.expected ?? 0)}`} detail={`${insights?.openWork.studentCount ?? 0} students`} />
                <Metric label="Collected" value={`₹${money(collected)}`} detail={`${money(insights?.kpis.collectionRate ?? 0)}% collection rate`} />
                <Metric label="Outstanding dues" value={`₹${money(outstanding)}`} detail={`${insights?.openWork.overdueCount ?? 0} overdue students`} />
              </>
            )}
            {canLedger && (
              <>
                <Metric label="Income" value={`₹${money(income)}`} detail="Income recorded in the ledger this month" />
                <Metric label="Expense" value={`₹${money(expense)}`} detail="Expenses recorded in the ledger this month" />
                <Metric label="Balance" value={`₹${money(surplus)}`} detail="Income minus expense this month" />
              </>
            )}
          </div>

          {canFees && (collected > 0 || outstanding > 0) && (
            <div className="grid gap-4 xl:grid-cols-2">
              <InsightPanel title="Collection status" description="Collected and still owed this month" icon={Landmark}>
                <InsightDonut data={[{ name: "Collected", value: collected }, { name: "Due", value: outstanding }]} label="Total" recordLabel="amount" />
              </InsightPanel>
              {terms.length > 0 && (
                <InsightPanel title="Collection by term" description="Share of each term collected this month" icon={BadgeIndianRupee}>
                  <InsightProgress data={terms.map((term) => ({ name: term.name, value: term.percent }))} unit="%" maximum={100} />
                </InsightPanel>
              )}
            </div>
          )}

          {canFees && trend.length > 0 && (
            <InsightPanel title="Collections this month" description="Recorded fee collections in this period" icon={ChartColumn}>
              <InsightBars data={trend.map((row) => ({ name: row.label, value: row.collected }))} />
            </InsightPanel>
          )}

          {canFees && collected === 0 && outstanding === 0 && terms.length === 0 && trend.length === 0 && (
            <p className="text-sm text-muted-foreground">No fee figures for this month yet.</p>
          )}
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {financeModules.filter((module) => (module.permission === "ledger" ? canLedger : canFees)).map((module) => {
          const Icon = module.icon
          return (
            <Link key={module.href} href={module.href} className="group block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Card className="relative h-full gap-0 overflow-hidden border-border/70 bg-gradient-to-br from-card via-card to-muted/40 py-0 shadow-sm transition-all duration-300 group-hover:-translate-y-0.5 group-hover:shadow-[0_12px_28px_-18px_rgba(15,23,42,0.42)]">
                <div className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${module.tone}`} />
                <CardHeader className="relative flex flex-row items-center gap-3 px-4 pb-2.5 pt-4">
                  <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${module.tint}`}><Icon className="h-[18px] w-[18px]" /></div>
                  <CardTitle className="text-base leading-5">{module.title}</CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4"><CardDescription className="line-clamp-2 text-[13px] leading-5">{module.description}</CardDescription></CardContent>
              </Card>
            </Link>
          )
        })}
      </section>
    </motion.div>
  )
}
