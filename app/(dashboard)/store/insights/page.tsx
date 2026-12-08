"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import {
  BadgeCheck,
  Clock,
  CreditCard,
  DollarSign,
  IndianRupee,
  Loader2,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
  Ticket,
  XCircle,
} from "lucide-react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useStoreInsights, useStoreCategories } from "@/hooks/use-store"
import { useAcademicYears } from "@/hooks/use-academic-years"
import { cn } from "@/lib/utils"
import { PulseCard, type PulseComparison } from "@/components/dashboard/pulse-card"

const PRESETS = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "year", label: "This year" },
] as const

function money(n: number) {
  return n.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 0 })
}

function toComparison(value: number | null | undefined): PulseComparison | undefined {
  if (value == null || Number.isNaN(value)) return undefined
  return {
    value,
    unit: "%",
    label: "vs last period",
    description: "Change compared with the previous period",
  }
}

export default function StoreInsightsPage() {
  const [preset, setPreset] = useState<string>("month")
  const [customerType, setCustomerType] = useState<string>("all")
  const [academicYearId, setAcademicYearId] = useState<string>("all")
  const [categoryId, setCategoryId] = useState<string>("all")

  const params = useMemo(() => {
    const next: Record<string, string> = { preset }
    if (customerType !== "all") next.customerType = customerType
    if (academicYearId !== "all") next.academicYearId = academicYearId
    if (categoryId !== "all") next.categoryId = categoryId
    return next
  }, [preset, customerType, academicYearId, categoryId])

  const { data, isLoading, isError } = useStoreInsights(params)
  const { data: categories } = useStoreCategories()
  const { data: yearsRes } = useAcademicYears()
  const years = yearsRes?.data?.rows || []

  return (
    <>
      <Breadcrumbs items={[{ label: "Store", href: "/store" }, { label: "Insights" }]} />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Store insights"
          description="Sales, collections, open dues, and stock for the school store."
        />

        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((item) => (
            <Button
              key={item.id}
              size="sm"
              variant={preset === item.id ? "default" : "outline"}
              onClick={() => setPreset(item.id)}
            >
              {item.label}
            </Button>
          ))}
          <Select value={customerType} onValueChange={setCustomerType}>
            <SelectTrigger className="h-8 w-[140px]">
              <SelectValue placeholder="Buyer" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All buyers</SelectItem>
              <SelectItem value="student">Students</SelectItem>
              <SelectItem value="external">Walk-in</SelectItem>
            </SelectContent>
          </Select>
          <Select value={academicYearId} onValueChange={setAcademicYearId}>
            <SelectTrigger className="h-8 w-[180px]">
              <SelectValue placeholder="Academic year" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All years</SelectItem>
              {years.map((year) => (
                <SelectItem key={year.id} value={year.id}>
                  {year.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger className="h-8 w-[180px]">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {(categories || []).map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading && (
          <div className="flex items-center justify-center py-16 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Loading insights…
          </div>
        )}

        {isError && (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Could not load store insights.
            </CardContent>
          </Card>
        )}

        {data && (
          <>
            <p className="text-xs text-muted-foreground">
              {new Date(data.range.from).toLocaleDateString("en-IN")} – {new Date(data.range.to).toLocaleDateString("en-IN")}
            </p>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <div className="h-full">
                <PulseCard
                  compact
                  title="Sales billed"
                  value={`₹${money(data.kpis.billed)}`}
                  icon={IndianRupee}
                  tone="amber"
                  comparison={toComparison(data.kpis.change.billed)}
                />
              </div>
              <div className="h-full">
                <PulseCard
                  compact
                  title="Collected"
                  value={`₹${money(data.kpis.collected)}`}
                  icon={BadgeCheck}
                  tone="emerald"
                  comparison={toComparison(data.kpis.change.collected)}
                />
              </div>
              <div className="h-full">
                <PulseCard
                  compact
                  title="Owed on these sales"
                  value={`₹${money(data.kpis.outstandingOnSales)}`}
                  description="Open amount on billed sales"
                  icon={CreditCard}
                  tone="rose"
                />
              </div>
              <div className="h-full">
                <PulseCard
                  compact
                  title="Refunded"
                  value={`₹${money(data.kpis.refunded)}`}
                  description="Refunds issued this period"
                  icon={RotateCcw}
                  tone="cyan"
                />
              </div>
              <div className="h-full">
                <PulseCard
                  compact
                  title="Sales"
                  value={String(data.kpis.salesCount)}
                  icon={ReceiptText}
                  tone="blue"
                  comparison={toComparison(data.kpis.change.salesCount)}
                />
              </div>
              <div className="h-full">
                <PulseCard
                  compact
                  title="Average ticket"
                  value={`₹${money(data.kpis.avgTicket)}`}
                  description="Average value per sale"
                  icon={Ticket}
                  tone="violet"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Link href="/store/dues" className="block h-full">
                <PulseCard
                  compact
                  title="Open store dues"
                  value={String(data.openWork.duesCount)}
                  description={`₹${money(data.openWork.duesAmount)} outstanding`}
                  icon={DollarSign}
                  tone="amber"
                />
              </Link>
              <Link href="/store/pending-items" className="block h-full">
                <PulseCard
                  compact
                  title="Pending items"
                  value={String(data.openWork.pendingItems)}
                  description="awaiting collection"
                  icon={Clock}
                  tone="rose"
                />
              </Link>
              <Link href="/store/orders" className="block h-full">
                <PulseCard
                  compact
                  title="Confirmed, not collected"
                  value={String(data.openWork.confirmedUncollected)}
                  description="ready to collect"
                  icon={ShoppingBag}
                  tone="blue"
                />
              </Link>
              <div className="h-full">
                <PulseCard
                  compact
                  title="Cancelled this period"
                  value={String(data.openWork.cancelledCount)}
                  description={`₹${money(data.openWork.cancelledBilled)} billed`}
                  icon={XCircle}
                  tone="violet"
                />
              </div>
            </div>

            <div className="grid gap-4 xl:grid-cols-5">
              <Card className="xl:col-span-3">
                <CardHeader>
                  <CardTitle className="text-base">Sales trend</CardTitle>
                  <CardDescription>Billed vs collected across the period</CardDescription>
                </CardHeader>
                <CardContent className="h-[280px]">
                  {data.trend.length === 0 ? (
                    <p className="py-16 text-center text-sm text-muted-foreground">No sales in this period.</p>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={data.trend}>
                        <defs>
                          <linearGradient id="storeSalesBilled" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.35} />
                            <stop offset="100%" stopColor="#f59e0b" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="storeSalesCollected" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                            <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip formatter={(value) => `₹${money(Number(value || 0))}`} />
                        <Area type="monotone" dataKey="billed" name="Billed" stroke="#f59e0b" strokeWidth={2.5} fill="url(#storeSalesBilled)" />
                        <Area type="monotone" dataKey="collected" name="Collected" stroke="#10b981" strokeWidth={2.5} fill="url(#storeSalesCollected)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              <Card className="xl:col-span-2">
                <CardHeader>
                  <CardTitle className="text-base">Payment mix</CardTitle>
                  <CardDescription>Share of collected amount by method</CardDescription>
                </CardHeader>
                <CardContent className="flex h-[280px] items-center">
                  <PaymentMixChart data={data.paymentMix} />
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 xl:grid-cols-5">
              <Card className="xl:col-span-2">
                <CardHeader>
                  <CardTitle className="text-base">Money flow</CardTitle>
                  <CardDescription>Billed, collected, owed and refunded</CardDescription>
                </CardHeader>
                <CardContent className="h-[280px]">
                  <MoneyFlowChart
                    data={[
                      { name: "Billed", value: data.kpis.billed, fill: "#f59e0b" },
                      { name: "Collected", value: data.kpis.collected, fill: "#10b981" },
                      { name: "Owed", value: data.kpis.outstandingOnSales, fill: "#f43f5e" },
                      { name: "Refunded", value: data.kpis.refunded, fill: "#06b6d4" },
                    ]}
                  />
                </CardContent>
              </Card>

              <Card className="xl:col-span-3">
                <CardHeader>
                  <CardTitle className="text-base">Top products</CardTitle>
                  <CardDescription>Highest revenue items this period</CardDescription>
                </CardHeader>
                <CardContent className="h-[280px]">
                  <TopProductsChart data={data.topProducts} />
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-base">Who owes the store</CardTitle>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/store/dues">All dues</Link>
                  </Button>
                </CardHeader>
                <CardContent className="space-y-2">
                  {data.openWork.topDues.length === 0 && (
                    <p className="text-sm text-muted-foreground">No open store dues.</p>
                  )}
                  {data.openWork.topDues.map((due) => (
                    <Link
                      key={due.id}
                      href={`/store/orders/${due.orderId}`}
                      className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm hover:bg-accent"
                    >
                      <div>
                        <p className="font-medium">{due.name}</p>
                        <p className="text-xs text-muted-foreground">{due.type}</p>
                      </div>
                      <p className="font-semibold text-amber-700 dark:text-amber-400">₹{money(due.outstanding)}</p>
                    </Link>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-base">Stock to watch</CardTitle>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/store/products">Products</Link>
                  </Button>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <StockList title="Out of stock" items={data.stock.outOfStock} empty="None" danger />
                  <StockList title="Low stock (≤ 5)" items={data.stock.lowStock} empty="None" />
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
              <Card className="xl:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-base">Recent sales</CardTitle>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/store/orders">History</Link>
                  </Button>
                </CardHeader>
                <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {data.recentSales.length === 0 && (
                    <p className="text-sm text-muted-foreground sm:col-span-full">No sales in this period.</p>
                  )}
                  {data.recentSales.map((sale) => (
                    <Link
                      key={sale.id}
                      href={`/store/orders/${sale.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm hover:bg-accent"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{sale.party}</p>
                        <p className="text-xs capitalize text-muted-foreground">
                          {sale.type} · {sale.status}
                        </p>
                      </div>
                      <p className="shrink-0 font-semibold">₹{money(sale.totalAmount)}</p>
                    </Link>
                  ))}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </motion.div>
    </>
  )
}

function StockList({
  title,
  items,
  empty,
  danger,
}: {
  title: string
  items: { id: string; name: string; stockQuantity: number; category: string | null }[]
  empty: string
  danger?: boolean
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-muted-foreground">{title}</p>
      {items.length === 0 && <p className="text-sm text-muted-foreground">{empty}</p>}
      <div className="space-y-1.5">
        {items.map((item) => (
          <div key={item.id} className="flex items-center justify-between text-sm">
            <span className="truncate">{item.name}</span>
            <span className={cn("shrink-0 font-medium", danger ? "text-red-600" : "text-amber-600")}>
              {item.stockQuantity}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

const PIE_COLORS = ["#06b6d4", "#10b981", "#8b5cf6", "#f59e0b", "#f43f5e", "#0ea5e9"]

const chartTooltipStyle = {
  background: "var(--card)",
  color: "var(--foreground)",
  border: "1px solid var(--border)",
  borderRadius: 12,
}

function formatMoney(n: number) {
  return `₹${money(n)}`
}

function PaymentMixChart({ data }: { data: { method: string; count: number; amount: number }[] }) {
  const total = data.reduce((sum, row) => sum + row.amount, 0)
  if (total === 0) {
    return <p className="w-full text-center text-sm text-muted-foreground">No payments in this period.</p>
  }
  const rows = data.map((row) => ({ name: row.method.replaceAll("_", " "), amount: row.amount }))
  return (
    <div className="flex w-full flex-col items-center gap-5 sm:flex-row sm:gap-6">
      <div className="relative h-48 w-48 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="amount" nameKey="name" innerRadius={56} outerRadius={82} paddingAngle={3} stroke="none">
              {rows.map((row, i) => (
                <Cell key={row.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={chartTooltipStyle} formatter={(value) => formatMoney(Number(value || 0))} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[11px] text-muted-foreground">Collected</span>
          <span className="text-base font-bold tabular-nums">{formatMoney(total)}</span>
        </div>
      </div>
      <ul className="w-full space-y-2.5">
        {rows.map((row, i) => (
          <li key={row.name} className="flex items-center gap-2 text-sm">
            <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
            <span className="min-w-0 flex-1 truncate capitalize text-muted-foreground">{row.name}</span>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{Math.round((row.amount / total) * 100)}%</span>
            <span className="w-20 shrink-0 text-right font-medium tabular-nums">{formatMoney(row.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function MoneyFlowChart({ data }: { data: { name: string; value: number; fill: string }[] }) {
  if (!data.some((d) => d.value > 0)) {
    return <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No sales activity in this period.</div>
  }
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border" />
        <XAxis dataKey="name" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={64} tickFormatter={(value) => formatMoney(Number(value))} />
        <Tooltip contentStyle={chartTooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} formatter={(value) => formatMoney(Number(value || 0))} />
        <Bar dataKey="value" name="Amount" radius={[6, 6, 0, 0]} maxBarSize={46}>
          {data.map((d) => (
            <Cell key={d.name} fill={d.fill} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

function TopProductsChart({ data }: { data: { productId: string | null; productName: string; quantity: number; revenue: number }[] }) {
  if (data.length === 0) {
    return <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No product sales in this period.</div>
  }
  const rows = data.slice(0, 8).map((row) => ({ name: row.productName, revenue: row.revenue }))
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }}>
        <defs>
          <linearGradient id="storeTopProductsGradient" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#0ea5e9" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} className="stroke-border" />
        <XAxis type="number" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(value) => formatMoney(Number(value))} />
        <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
        <Tooltip contentStyle={chartTooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} formatter={(value) => formatMoney(Number(value || 0))} />
        <Bar dataKey="revenue" name="Revenue" fill="url(#storeTopProductsGradient)" radius={[0, 6, 6, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  )
}
