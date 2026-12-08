"use client"

import { use, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { ArrowLeft, ClipboardList, Download, Loader2 } from "lucide-react"
import { format } from "date-fns"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useStoreOrder, useUpdateStoreOrderStatus } from "@/hooks/use-store"
import { Can } from "@/components/shared/can"
import { CancelOrderDialog } from "@/components/store/cancel-order-dialog"
import { printDocumentsApi } from "@/lib/api/print-documents"
import { toast } from "sonner"

const statusClass: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  confirmed: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  collected: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
}

function statusKey(status?: string) {
  return (status || "").toLowerCase()
}

export default function StoreOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const { data: order, isLoading, isError } = useStoreOrder(id)
  const updateStatus = useUpdateStoreOrderStatus()
  const [cancelOpen, setCancelOpen] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const studentName = order?.enrollment?.student
    ? `${order.enrollment.student.firstName} ${order.enrollment.student.lastName}`
    : order?.customerName || "Walk-in"
  const isStudent = order?.customerType !== "external" && !!order?.enrollment
  const key = statusKey(order?.status)

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Store", href: "/store" },
          { label: "Orders", href: "/store/orders" },
          { label: order ? `#${order.id.slice(0, 8)}` : "Order" },
        ]}
      />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title={isLoading ? "Order" : `Sale ${order ? `#${order.id.slice(0, 8)}` : ""}`}
          description="Store sale details, items, pending stock, and outstanding due."
        >
          <div className="flex flex-wrap gap-2">
            {order ? (
              <Button
                variant="outline"
                disabled={downloading}
                onClick={async () => {
                  try {
                    setDownloading(true)
                    await printDocumentsApi.storeBill(order.id)
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "Could not download bill")
                  } finally {
                    setDownloading(false)
                  }
                }}
              >
                <Download className="mr-2 h-4 w-4" />
                {downloading ? "Preparing…" : "Download PDF"}
              </Button>
            ) : null}
            <Button variant="outline" onClick={() => router.push("/store/orders")}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to history
            </Button>
          </div>
        </PageHeader>

        {isLoading && (
          <div className="flex items-center justify-center py-16 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Loading order…
          </div>
        )}

        {isError && (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Could not load this order.
            </CardContent>
          </Card>
        )}

        {order && (
          <div className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-500/10">
                    <ClipboardList className="h-5 w-5 text-amber-600" />
                  </div>
                  <div>
                    <CardTitle className="text-base">{studentName}</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      {isStudent
                        ? `Student · ${order.enrollment?.rollNumber || "—"} · ${order.enrollment?.section?.sectionName || "—"}`
                        : `Walk-in${order.customerPhone ? ` · ${order.customerPhone}` : ""}`}
                    </p>
                  </div>
                </div>
                <Badge className={statusClass[key] || ""} variant="outline">
                  {order.status}
                </Badge>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">Sale date</p>
                  <p className="text-sm font-medium">{format(new Date(order.orderDate), "d MMM yyyy, h:mm a")}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Bill total</p>
                  <p className="text-sm font-semibold">₹{Number(order.totalAmount).toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Payment</p>
                  <p className="text-sm font-medium capitalize">
                    {order.paymentMethod?.replaceAll("_", " ") || "—"}
                    {order.paymentMode ? ` · ${order.paymentMode}` : ""}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Items</CardTitle>
              </CardHeader>
              <CardContent>
                {order.items && order.items.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>Qty</TableHead>
                        <TableHead className="text-right">Unit</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {order.items.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <p className="font-medium">{item.productName}</p>
                            {item.isReturned && (
                              <p className="text-xs text-muted-foreground">Returned</p>
                            )}
                          </TableCell>
                          <TableCell>{item.quantity}</TableCell>
                          <TableCell className="text-right">₹{Number(item.unitPrice).toFixed(2)}</TableCell>
                          <TableCell className="text-right">₹{Number(item.totalPrice).toFixed(2)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <p className="text-sm text-muted-foreground">No line items.</p>
                )}
                <div className="mt-4 flex flex-wrap justify-end gap-6 text-sm">
                  <div>
                    <span className="text-muted-foreground">Actual </span>
                    <span className="font-medium">₹{Number(order.actualTotalAmount).toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Discount </span>
                    <span className="font-medium">₹{Number(order.discountAmount).toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Payable </span>
                    <span className="font-semibold">₹{Number(order.totalAmount).toFixed(2)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {order.dues && order.dues.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Store outstanding</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {order.dues.map((due) => {
                    const remaining = Number(due.totalDueAmount) - Number(due.paidAmount)
                    return (
                      <div key={due.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                        <div>
                          <p className="font-medium">
                            ₹{remaining.toFixed(2)} still owed to the store
                          </p>
                          <p className="text-xs text-muted-foreground capitalize">
                            {due.status.replaceAll("_", " ")} · paid ₹{Number(due.paidAmount).toFixed(2)} of ₹
                            {Number(due.totalDueAmount).toFixed(2)}
                          </p>
                        </div>
                        <Button variant="outline" size="sm" asChild>
                          <Link href="/store/dues">Open dues</Link>
                        </Button>
                      </div>
                    )
                  })}
                </CardContent>
              </Card>
            )}

            <Can permission="store:process">
              <div className="flex flex-wrap gap-2">
                {key === "pending" && (
                  <Button
                    onClick={() => updateStatus.mutate({ id: order.id, data: { status: "confirmed" } })}
                    disabled={updateStatus.isPending}
                  >
                    Confirm sale
                  </Button>
                )}
                {key === "confirmed" && (
                  <Button
                    onClick={() => updateStatus.mutate({ id: order.id, data: { status: "collected" } })}
                    disabled={updateStatus.isPending}
                  >
                    Mark collected
                  </Button>
                )}
                {key !== "cancelled" && (
                  <Button variant="destructive" onClick={() => setCancelOpen(true)}>
                    Cancel and refund
                  </Button>
                )}
              </div>
            </Can>
            <CancelOrderDialog open={cancelOpen} onOpenChange={setCancelOpen} order={order} />

          </div>
        )}
      </motion.div>
    </>
  )
}
