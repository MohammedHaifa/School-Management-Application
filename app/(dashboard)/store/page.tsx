"use client"

import { motion } from "framer-motion"
import Link from "next/link"
import {
  BarChart3,
  FolderTree,
  Package,
  ShoppingBag,
  ClipboardList,
  Clock,
  Hand,
  DollarSign,
  RotateCcw,
  ArrowRight,
  PackageCheck,
  WalletCards,
} from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { InsightBars, InsightDonut, InsightPanel, InsightProgress, Metric } from "@/components/dashboard/insight-charts"

const modules = [
  {
    title: "Insights",
    description: "Sales billed vs collected, open dues, product mix, and stock to watch — from store data only.",
    icon: BarChart3,
    href: "/store/insights",
    color: "from-indigo-500 to-violet-600",
    lightColor: "bg-indigo-50 dark:bg-indigo-950/30",
    iconColor: "text-indigo-600 dark:text-indigo-400",
  },
  {
    title: "Categories",
    description: "Manage store categories — create, edit, and organize product categories with sort order and status control.",
    icon: FolderTree,
    href: "/store/categories",
    color: "from-blue-500 to-blue-600",
    lightColor: "bg-blue-50 dark:bg-blue-950/30",
    iconColor: "text-blue-600 dark:text-blue-400",
  },
  {
    title: "Products",
    description: "Manage store products — add, edit, and track stock. Assign products to categories and sections.",
    icon: Package,
    href: "/store/products",
    color: "from-emerald-500 to-emerald-600",
    lightColor: "bg-emerald-50 dark:bg-emerald-950/30",
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
  {
    title: "Kits",
    description: "Create and manage kit templates — group products together as reusable kits for quick order placement.",
    icon: ShoppingBag,
    href: "/store/kits",
    color: "from-violet-500 to-violet-600",
    lightColor: "bg-violet-50 dark:bg-violet-950/30",
    iconColor: "text-violet-600 dark:text-violet-400",
  },
  {
    title: "New Sale",
    description: "Counter sale — add products or kits to the cart, apply discount, and take payment.",
    icon: Hand,
    href: "/store/new-sale",
    color: "from-orange-500 to-orange-600",
    lightColor: "bg-orange-50 dark:bg-orange-950/30",
    iconColor: "text-orange-600 dark:text-orange-400",
  },
  {
    title: "Orders",
    description: "Order history — view past sales, status, and collection. New sales are created from New Sale.",
    icon: ClipboardList,
    href: "/store/orders",
    color: "from-amber-500 to-amber-600",
    lightColor: "bg-amber-50 dark:bg-amber-950/30",
    iconColor: "text-amber-600 dark:text-amber-400",
  },
  {
    title: "Pending Items",
    description: "Track items that were out of stock at order time. Mark items as collected when they become available.",
    icon: Clock,
    href: "/store/pending-items",
    color: "from-rose-500 to-rose-600",
    lightColor: "bg-rose-50 dark:bg-rose-950/30",
    iconColor: "text-rose-600 dark:text-rose-400",
  },
  {
    title: "Dues",
    description: "Track and manage outstanding payments. View due amounts, record payments, and settle pending balances.",
    icon: DollarSign,
    href: "/store/dues",
    color: "from-cyan-500 to-cyan-600",
    lightColor: "bg-cyan-50 dark:bg-cyan-950/30",
    iconColor: "text-cyan-600 dark:text-cyan-400",
  },
  {
    title: "Returns",
    description: "Process product returns and exchanges. Issue refunds and restock returned items automatically.",
    icon: RotateCcw,
    href: "/store/returns",
    color: "from-pink-500 to-pink-600",
    lightColor: "bg-pink-50 dark:bg-pink-950/30",
    iconColor: "text-pink-600 dark:text-pink-400",
  },
]

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
}

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring" as const,
      stiffness: 100,
      damping: 15,
    },
  },
}

export default function StorePage() {
  return (
    <div className="w-full min-w-0 space-y-6">
      <Breadcrumbs items={[{ label: "Store" }]} />
      <PageHeader
        title="Store"
        description="Insights, counter sales, stock, dues, and returns — kept separate from school fees."
      />

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid max-w-5xl grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        {modules.map((module) => {
          const Icon = module.icon
          return (
            <motion.div key={module.href} variants={cardVariants} className="h-full">
              <Link href={module.href} className="group block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
                <Card className="relative h-full gap-0 overflow-hidden border-border/70 bg-gradient-to-br from-card via-card to-muted/40 py-0 shadow-sm transition-all duration-300 ease-out group-hover:-translate-y-0.5 group-hover:shadow-[0_12px_28px_-18px_rgba(15,23,42,0.42)]">
                  <div className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${module.color}`} />
                  <div aria-hidden="true" className={`absolute -right-12 -top-14 h-32 w-32 rounded-full ${module.lightColor} opacity-30 blur-2xl transition-opacity duration-300 group-hover:opacity-60`} />
                  <CardHeader className="relative flex flex-row items-center gap-3 px-4 pb-2.5 pt-4">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-current/10 ${module.lightColor}`}>
                      <Icon className={`h-[18px] w-[18px] ${module.iconColor}`} />
                    </div>
                    <CardTitle className="min-w-0 flex-1 text-base leading-5 tracking-tight">{module.title}</CardTitle>
                    <span className={`flex h-7 w-7 shrink-0 translate-x-1 items-center justify-center rounded-full border border-current/10 bg-background/70 opacity-0 shadow-sm transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100 ${module.iconColor}`} aria-hidden="true"><ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" /></span>
                  </CardHeader>
                  <CardContent className="relative px-4 pb-4">
                    <CardDescription className="line-clamp-2 text-[13px] leading-5">{module.description}</CardDescription>
                  </CardContent>
                </Card>
              </Link>
            </motion.div>
          )
        })}
      </motion.div>

      <section className="space-y-4 pt-2">
        <div className="grid gap-3 sm:grid-cols-3"><Metric label="Sales today" value="₹24,680" detail="34 completed counter sales" /><Metric label="Stock available" value="1,842" detail="Items ready to sell" /><Metric label="Pending collection" value="₹6,450" detail="12 open store dues" /></div>
        <div className="grid gap-4 xl:grid-cols-2">
          <InsightPanel title="Stock health" description="Current inventory status" icon={PackageCheck}><InsightDonut data={[{ name: "Available", value: 1842 }, { name: "Low stock", value: 86 }, { name: "Out of stock", value: 24 }]} label="Items" recordLabel="items" /></InsightPanel>
          <InsightPanel title="Top store categories" description="Sales volume this month" icon={ShoppingBag}><InsightProgress data={[{ name: "Uniforms", value: 78 }, { name: "Books & stationery", value: 64 }, { name: "Sports", value: 42 }, { name: "Kits", value: 31 }]} unit=" orders" /></InsightPanel>
        </div>
        <InsightPanel title="Weekly sales" description="Collected store sales over the current week" icon={WalletCards}><InsightBars data={[{ name: "Mon", value: 18600 }, { name: "Tue", value: 22400 }, { name: "Wed", value: 19750 }, { name: "Thu", value: 26800 }, { name: "Fri", value: 24680 }]} unit="" /></InsightPanel>
      </section>
    </div>
  )
}
