"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Eye, Pencil, Trash2, Plus, MoreVertical } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useDeleteRoute, useRoutes } from "@/hooks/use-transportation"
import { usePermission } from "@/hooks/use-permission"
import { ViewRouteDialog } from "@/components/transportation/routes/view-route-dialog"
import { DeleteRouteDialog } from "@/components/transportation/routes/delete-route-dialog"
import { RoutesFeatureDisabled } from "@/components/transportation/routes/route-disabled"
import { isPublicTransportRoutesEnabled } from "@/lib/transport/public-flags"
import { format } from "date-fns"
import { toast } from "@/components/ui/sonner"
import type { TransportRoute } from "@/lib/api/transportation"
import Link from "next/link"

export default function TransportRoutesPage() {
  const routesEnabled = isPublicTransportRoutesEnabled()
  const { data: routesData, isLoading } = useRoutes(undefined)
  const deleteRoute = useDeleteRoute()
  const canWrite = usePermission("transport:write")

  const [viewOpen, setViewOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [selected, setSelected] = useState<TransportRoute | null>(null)

  if (!routesEnabled) return <RoutesFeatureDisabled />

  const routes: TransportRoute[] = routesData || []

  const handleBulkDelete = async (selectedRows: TransportRoute[]) => {
    try {
      await Promise.all(selectedRows.map((row) => deleteRoute.mutateAsync(row.id)))
      toast.success(`Successfully deleted ${selectedRows.length} route(s)`)
    } catch {
      toast.error("Failed to delete some routes")
    }
  }

  const columns = [
    { field: "name", headerName: "Name" },
    { field: "status", headerName: "Status" },
    { field: "startName", headerName: "Start" },
    { field: "stops", headerName: "Stops" },
    { field: "vehicles", headerName: "Vehicles" },
    { field: "createdAt", headerName: "Created" },
  ]

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Transportation", href: "/transportation" },
          { label: "Routes" },
        ]}
      />
      <PageHeader title="Routes" description="Name a start, add the next stop, and draw the driving path.">
        {canWrite ? (
          <Link href="/transportation/routes/create">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Route
            </Button>
          </Link>
        ) : null}
      </PageHeader>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <DynamicDataTable
          data={routes}
          apiColumns={columns}
          isLoading={isLoading}
          onBulkDelete={canWrite ? handleBulkDelete : undefined}
          idField="id"
          renderCell={({ row, field }: { row: TransportRoute; field: string; value: unknown }) => {
            if (field === "status") {
              return <span className="capitalize">{row.status}</span>
            }
            if (field === "stops") {
              return <span>{row._count?.stops ?? row.stops?.length ?? 0}</span>
            }
            if (field === "vehicles") {
              return <span>{row._count?.vehicles ?? row.vehicles?.length ?? 0}</span>
            }
            if (field === "createdAt") {
              return (
                <span className="text-sm text-muted-foreground">
                  {format(new Date(row.createdAt), "MMM d, yyyy")}
                </span>
              )
            }
            return undefined
          }}
          renderActions={(row: TransportRoute) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => {
                    setSelected(row)
                    setViewOpen(true)
                  }}
                >
                  <Eye className="mr-2 h-4 w-4" />
                  View
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={`/transportation/routes/${row.id}/edit`}>
                    <Pencil className="mr-2 h-4 w-4" />
                    {canWrite ? "Edit" : "Open"}
                  </Link>
                </DropdownMenuItem>
                {canWrite ? (
                  <DropdownMenuItem
                    onClick={() => {
                      setSelected(row)
                      setDeleteOpen(true)
                    }}
                    className="text-destructive"
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />
      </motion.div>

      <ViewRouteDialog open={viewOpen} onOpenChange={setViewOpen} route={selected} />
      <DeleteRouteDialog open={deleteOpen} onOpenChange={setDeleteOpen} route={selected} />
    </div>
  )
}
