"use client"

import { useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { motion } from "framer-motion"
import { Eye, Pencil, Trash2, Plus, MoreVertical, Clock, UserRoundCheck } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  useVehicles,
  useDeleteVehicle,
  useDriverAssignments,
  useDeleteDriverAssignment,
} from "@/hooks/use-transportation"
import { usePermission } from "@/hooks/use-permission"
import { ViewVehicleDialog } from "@/components/transportation/vehicles/view-vehicle-dialog"
import { DeleteVehicleDialog } from "@/components/transportation/vehicles/delete-vehicle-dialog"
import { ViewDriverAssignmentDialog } from "@/components/transportation/driver-assignments/view-driver-assignment-dialog"
import { DeleteDriverAssignmentDialog } from "@/components/transportation/driver-assignments/delete-driver-assignment-dialog"
import { format } from "date-fns"
import { toast } from "@/components/ui/sonner"
import type { DriverAssignment, Vehicle } from "@/lib/api/transportation"
import Link from "next/link"

export default function VehiclesPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = searchParams.get("tab") === "drivers" ? "drivers" : "fleet"

  const { data: vehiclesData, isLoading } = useVehicles()
  const { data: assignmentsData, isLoading: assignmentsLoading } = useDriverAssignments()
  const deleteVehicle = useDeleteVehicle()
  const deleteAssignment = useDeleteDriverAssignment()
  const canWrite = usePermission("transport:write")
  const canAssign = usePermission("transport:assign")

  const [viewOpen, setViewOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [selected, setSelected] = useState<Vehicle | null>(null)
  const [viewAssignmentOpen, setViewAssignmentOpen] = useState(false)
  const [deleteAssignmentOpen, setDeleteAssignmentOpen] = useState(false)
  const [selectedAssignment, setSelectedAssignment] = useState<DriverAssignment | null>(null)

  const vehicles: Vehicle[] = vehiclesData || []
  const assignments: DriverAssignment[] = assignmentsData || []

  const driverByVehicle = useMemo(() => {
    const map = new Map<string, DriverAssignment[]>()
    for (const row of assignments) {
      if (row.status && String(row.status).toLowerCase() !== "active") continue
      const list = map.get(row.vehicleId) || []
      list.push(row)
      map.set(row.vehicleId, list)
    }
    return map
  }, [assignments])

  const setTab = (next: string) => {
    const href = next === "drivers" ? "/transportation/vehicles?tab=drivers" : "/transportation/vehicles"
    router.replace(href)
  }

  const handleBulkDelete = async (selectedRows: Vehicle[]) => {
    try {
      await Promise.all(selectedRows.map((row) => deleteVehicle.mutateAsync(row.id)))
      toast.success(`Successfully deleted ${selectedRows.length} vehicle(s)`)
    } catch {
      toast.error("Failed to delete some vehicles")
    }
  }

  const handleBulkDeleteAssignments = async (selectedRows: DriverAssignment[]) => {
    try {
      await Promise.all(selectedRows.map((row) => deleteAssignment.mutateAsync(row.id)))
      toast.success(`Successfully deleted ${selectedRows.length} assignment(s)`)
    } catch {
      toast.error("Failed to delete some assignments")
    }
  }

  const vehicleColumns = [
    { field: "name", headerName: "Name" },
    { field: "registrationNumber", headerName: "Registration No." },
    { field: "capacity", headerName: "Capacity" },
    { field: "driver", headerName: "Driver" },
    { field: "status", headerName: "Status" },
    { field: "createdAt", headerName: "Created" },
  ]

  const assignmentColumns = [
    { field: "driver", headerName: "Driver" },
    { field: "vehicle", headerName: "Vehicle" },
    { field: "isPrimaryDriver", headerName: "Primary" },
    { field: "status", headerName: "Status" },
    { field: "assignedDate", headerName: "Assigned Date" },
  ]

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Transportation", href: "/transportation" },
          { label: "Vehicles" },
        ]}
      />
      <PageHeader
        title="Vehicles"
        description="School names (Bus 1, Bus 1A) are duties. The same government plate can appear on more than one name for a later route."
      >
        {tab === "drivers" ? (
          canAssign ? (
            <Link href="/transportation/driver-assignments/create">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Assign Driver
              </Button>
            </Link>
          ) : null
        ) : canWrite ? (
          <Link href="/transportation/vehicles/create">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Vehicle
            </Button>
          </Link>
        ) : null}
      </PageHeader>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="fleet">Fleet</TabsTrigger>
          <TabsTrigger value="drivers">Drivers</TabsTrigger>
        </TabsList>

        <TabsContent value="fleet">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
            <DynamicDataTable
              data={vehicles}
              apiColumns={vehicleColumns}
              isLoading={isLoading}
              onBulkDelete={canWrite ? handleBulkDelete : undefined}
              idField="id"
              renderCell={({ row, field }: { row: Vehicle; field: string; value: unknown }) => {
                if (field === "registrationNumber") {
                  const others = row.samePlateDuties || []
                  return (
                    <span>
                      {row.registrationNumber || "—"}
                      {others.length ? (
                        <span className="block text-xs text-muted-foreground">
                          Also {others.map((item) => item.name).join(", ")}
                        </span>
                      ) : null}
                    </span>
                  )
                }
                if (field === "capacity") {
                  return <span>{row.capacity} seats</span>
                }
                if (field === "driver") {
                  const drivers = (driverByVehicle.get(row.id) || [])
                    .slice()
                    .sort((a, b) => Number(b.isPrimaryDriver) - Number(a.isPrimaryDriver))
                    .map((item) => item.driver?.fullName)
                    .filter(Boolean)
                  return <span>{drivers.length ? drivers.join(", ") : "Not assigned"}</span>
                }
                if (field === "status") {
                  return <span className="text-sm font-medium">{row.status}</span>
                }
                if (field === "createdAt" || field === "updatedAt") {
                  return (
                    <span className="text-sm text-muted-foreground">
                      {format(new Date(row[field as keyof Vehicle] as string), "MMM d, yyyy")}
                    </span>
                  )
                }
                return undefined
              }}
              renderActions={(row: Vehicle) => (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => {
                      setSelected(row)
                      setViewOpen(true)
                    }}>
                      <Eye className="mr-2 h-4 w-4" />
                      View
                    </DropdownMenuItem>
                    {canAssign ? (
                      <DropdownMenuItem asChild>
                        <Link href={`/transportation/driver-assignments/create?vehicleId=${row.id}`}>
                          <UserRoundCheck className="mr-2 h-4 w-4" />
                          Assign driver
                        </Link>
                      </DropdownMenuItem>
                    ) : null}
                    {canWrite ? (
                      <>
                        <DropdownMenuItem asChild>
                          <Link href={`/transportation/vehicles/${row.id}/edit`}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link href={`/transportation/vehicles/${row.id}/delay`}>
                            <Clock className="mr-2 h-4 w-4" />
                            Report delay
                          </Link>
                        </DropdownMenuItem>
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
                      </>
                    ) : null}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            />
          </motion.div>
        </TabsContent>

        <TabsContent value="drivers">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
            <DynamicDataTable
              data={assignments}
              apiColumns={assignmentColumns}
              isLoading={assignmentsLoading}
              onBulkDelete={canAssign ? handleBulkDeleteAssignments : undefined}
              idField="id"
              renderCell={({ row, field }: { row: DriverAssignment; field: string; value: unknown }) => {
                if (field === "driver") {
                  return <span>{row.driver?.fullName || "—"}</span>
                }
                if (field === "vehicle") {
                  return <span>{row.vehicle?.name || "—"}</span>
                }
                if (field === "isPrimaryDriver") {
                  return <span>{row.isPrimaryDriver ? "Yes" : "No"}</span>
                }
                if (field === "status") {
                  return <span className="text-sm font-medium">{row.status}</span>
                }
                if (field === "assignedDate") {
                  return (
                    <span className="text-sm text-muted-foreground">
                      {format(new Date(row.assignedDate), "MMM d, yyyy")}
                    </span>
                  )
                }
                return undefined
              }}
              renderActions={(row: DriverAssignment) => (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => {
                        setSelectedAssignment(row)
                        setViewAssignmentOpen(true)
                      }}
                    >
                      <Eye className="mr-2 h-4 w-4" />
                      View
                    </DropdownMenuItem>
                    {canAssign ? (
                      <>
                        <DropdownMenuItem asChild>
                          <Link href={`/transportation/driver-assignments/${row.id}/edit`}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            setSelectedAssignment(row)
                            setDeleteAssignmentOpen(true)
                          }}
                          className="text-destructive"
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </>
                    ) : null}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            />
          </motion.div>
        </TabsContent>
      </Tabs>

      <ViewVehicleDialog open={viewOpen} onOpenChange={setViewOpen} vehicle={selected} />
      <DeleteVehicleDialog open={deleteOpen} onOpenChange={setDeleteOpen} vehicle={selected} />
      <ViewDriverAssignmentDialog
        open={viewAssignmentOpen}
        onOpenChange={setViewAssignmentOpen}
        assignment={selectedAssignment}
      />
      <DeleteDriverAssignmentDialog
        open={deleteAssignmentOpen}
        onOpenChange={setDeleteAssignmentOpen}
        assignment={selectedAssignment}
      />
    </div>
  )
}
