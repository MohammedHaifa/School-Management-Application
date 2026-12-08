"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { DollarSign, Eye, MoreVertical, ExternalLink } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useStoreDues } from "@/hooks/use-store"
import { ViewDueDialog } from "@/components/store/view-due-dialog"
import { format } from "date-fns"
import type { StoreDue } from "@/lib/api/store"

export default function StoreDuesPage() {
  const router = useRouter()
  const { data: duesData, isLoading: duesLoading } = useStoreDues()

  const [viewDueOpen, setViewDueOpen] = useState(false)
  const [selectedDue, setSelectedDue] = useState<StoreDue | null>(null)

  const dues: StoreDue[] = duesData || []

  const totals = useMemo(() => {
    const original = dues.reduce((sum, due) => sum + Number(due.totalDueAmount || 0), 0)
    const collected = dues.reduce((sum, due) => sum + Number(due.paidAmount || 0), 0)
    const outstanding = original - collected
    const openCount = dues.filter((due) => due.status !== "settled").length
    return { original, collected, outstanding, openCount, count: dues.length }
  }, [dues])

  const money = (n: number) =>
    n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  const handleViewDue = (due: StoreDue) => {
    setSelectedDue(due)
    setViewDueOpen(true)
  }

  const dueColumns = [
    { field: "customerName", headerName: "Student / Walk-in" },
    { field: "customerType", headerName: "Sale type" },
    { field: "outstanding", headerName: "Owes the store" },
    { field: "paidAmount", headerName: "Collected" },
    { field: "status", headerName: "Status" },
    { field: "createdAt", headerName: "Created At" },
  ]

  return (
    <>
      <Breadcrumbs items={[{ label: "Store", href: "/store" }, { label: "Dues" }]} />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Store dues"
          description="Money still owed to the school store on a sale. This is not a customer bill issued by the parent."
        />

        <DynamicDataTable
          data={dues}
          apiColumns={dueColumns}
          isLoading={duesLoading}
          idField="id"
          renderCell={({ row, field }: { row: StoreDue; field: string; value: unknown }) => {
            if (field === "customerName") {
              return (
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500/20 to-amber-500/10">
                    <DollarSign className="h-4 w-4 text-amber-500" />
                  </div>
                  <div>
                    <p className="font-medium">{row.customerName}</p>
                    <p className="text-xs text-muted-foreground">
                      Store sale {row.orderId ? `#${row.orderId.slice(0, 8)}` : ""}
                    </p>
                  </div>
                </div>
              )
            }

            if (field === "customerType") {
              return (
                <span className="text-sm text-muted-foreground">
                  {row.customerType === "external" ? "Walk-in" : "Student"}
                </span>
              )
            }

            if (field === "outstanding") {
              const remaining = Number(row.totalDueAmount) - Number(row.paidAmount)
              return <span className="text-sm font-semibold text-amber-700 dark:text-amber-400">₹{remaining.toFixed(2)}</span>
            }

            if (field === "paidAmount") {
              return <span className="text-sm font-medium text-green-600">₹{Number(row.paidAmount).toFixed(2)}</span>
            }

            if (field === "status") {
              const statusColors: Record<string, string> = {
                pending: "text-red-600 bg-red-100",
                partially_paid: "text-yellow-600 bg-yellow-100",
                settled: "text-green-600 bg-green-100",
                written_off: "text-slate-600 bg-slate-100",
              }
              return (
                <span className={`text-xs font-medium px-2 py-1 rounded-full ${statusColors[row.status] || ""}`}>
                  {row.status.replace("_", " ")}
                </span>
              )
            }

            if (field === "createdAt" || field === "updatedAt") {
              return (
                <span className="text-sm text-muted-foreground">
                  {format(new Date(row[field as keyof StoreDue] as string), "MMM d, yyyy")}
                </span>
              )
            }

            return undefined
          }}
          renderActions={(row: StoreDue) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleViewDue(row)}>
                  <Eye className="mr-2 h-4 w-4" />
                  Record payment
                </DropdownMenuItem>
                {row.orderId && (
                  <DropdownMenuItem onClick={() => router.push(`/store/orders/${row.orderId}`)}>
                    <ExternalLink className="mr-2 h-4 w-4" />
                    View sale
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />

        {!duesLoading && dues.length > 0 && (
          <div className="rounded-xl border bg-card px-4 py-3">
            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <p className="text-xs text-muted-foreground">Open dues</p>
                <p className="text-sm font-semibold">
                  {totals.openCount} of {totals.count}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Original shortfall</p>
                <p className="text-sm font-semibold">₹{money(totals.original)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Collected</p>
                <p className="text-sm font-semibold text-emerald-600">₹{money(totals.collected)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Still owed to the store</p>
                <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">₹{money(totals.outstanding)}</p>
              </div>
            </div>
          </div>
        )}
      </motion.div>

      <ViewDueDialog open={viewDueOpen} onOpenChange={setViewDueOpen} due={selectedDue} />
    </>
  )
}
