"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Eye, MoreVertical } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useStoreOrders, useUpdateStoreOrderStatus } from "@/hooks/use-store"
import { CancelOrderDialog } from "@/components/store/cancel-order-dialog"
import { format } from "date-fns"
import type { StoreOrder } from "@/lib/api/store"

export default function StoreOrdersPage() {
  const router = useRouter()
  const { data: ordersData, isLoading: ordersLoading } = useStoreOrders()
  const updateOrderStatus = useUpdateStoreOrderStatus()

  const orders: StoreOrder[] = ordersData || []
  const [cancelOrder, setCancelOrder] = useState<StoreOrder | null>(null)

  const handleViewOrder = (order: StoreOrder) => {
    router.push(`/store/orders/${order.id}`)
  }

  const handleConfirmOrder = (order: StoreOrder) => {
    updateOrderStatus.mutate({ id: order.id, data: { status: "confirmed" } })
  }

  const handleCollectOrder = (order: StoreOrder) => {
    updateOrderStatus.mutate({ id: order.id, data: { status: "collected" } })
  }

  const orderColumns = [
    { field: "enrollment", headerName: "Student" },
    { field: "orderDate", headerName: "Order Date" },
    { field: "totalAmount", headerName: "Total Amount" },
    { field: "status", headerName: "Status" },
    { field: "remarks", headerName: "Remarks" },
    { field: "createdAt", headerName: "Created At" },
  ]

  return (
    <>
      <Breadcrumbs items={[{ label: "Store", href: "/store" }, { label: "Orders" }]} />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Order history"
          description="Past store sales. Create a new sale from Store → New Sale."
        />

        <DynamicDataTable
          data={orders}
          apiColumns={orderColumns}
          isLoading={ordersLoading}
          idField="id"
          renderCell={({ row, field }: { row: StoreOrder; field: string; value: unknown }) => {
            if (field === "enrollment") {
              const name = row.enrollment?.student
                ? `${row.enrollment.student.firstName} ${row.enrollment.student.lastName}`
                : row.customerName || "Walk-in"
              return (
                <div className="flex flex-col">
                  <span className="font-medium">{name}</span>
                  <span className="text-xs text-muted-foreground">
                    {row.enrollment?.rollNumber
                      ? `Student · ${row.enrollment.rollNumber}`
                      : "Walk-in"}
                  </span>
                </div>
              )
            }

            if (field === "orderDate") {
              return (
                <span className="text-sm text-muted-foreground">
                  {format(new Date(row.orderDate), "MMM d, yyyy")}
                </span>
              )
            }

            if (field === "totalAmount") {
              return <span className="text-sm font-medium">₹{Number(row.totalAmount).toFixed(2)}</span>
            }

            if (field === "status") {
              const key = row.status.toLowerCase()
              const statusColors: Record<string, string> = {
                pending: "text-yellow-600 bg-yellow-100",
                confirmed: "text-blue-600 bg-blue-100",
                collected: "text-green-600 bg-green-100",
                cancelled: "text-red-600 bg-red-100",
              }
              return (
                <span className={`text-xs font-medium px-2 py-1 rounded-full capitalize ${statusColors[key] || ""}`}>
                  {row.status}
                </span>
              )
            }

            if (field === "remarks") {
              return <span className="text-sm text-muted-foreground">{row.remarks || "—"}</span>
            }

            if (field === "createdAt" || field === "updatedAt") {
              return (
                <span className="text-sm text-muted-foreground">
                  {format(new Date(row[field as keyof StoreOrder] as string), "MMM d, yyyy")}
                </span>
              )
            }

            return undefined
          }}
          renderActions={(row: StoreOrder) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleViewOrder(row)}>
                  <Eye className="mr-2 h-4 w-4" />
                  View Details
                </DropdownMenuItem>
                {row.status.toLowerCase() === "pending" && (
                  <DropdownMenuItem onClick={() => handleConfirmOrder(row)}>
                    Confirm
                  </DropdownMenuItem>
                )}
                {row.status.toLowerCase() === "confirmed" && (
                  <DropdownMenuItem onClick={() => handleCollectOrder(row)}>
                    Mark Collected
                  </DropdownMenuItem>
                )}
                {row.status.toLowerCase() !== "cancelled" && (
                  <DropdownMenuItem
                    onClick={() => setCancelOrder(row)}
                    className="text-destructive focus:text-destructive"
                  >
                    Cancel and refund
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />
      </motion.div>

      <CancelOrderDialog
        open={!!cancelOrder}
        onOpenChange={(open) => {
          if (!open) setCancelOrder(null)
        }}
        order={cancelOrder}
      />
    </>
  )
}
