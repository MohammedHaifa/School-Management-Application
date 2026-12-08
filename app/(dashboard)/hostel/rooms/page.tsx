"use client"

import { useMemo, useState } from "react"
import { motion } from "framer-motion"
import { DoorOpen, MoreHorizontal, Pencil, Trash2 } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { EmptyState } from "@/components/shared/empty-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DynamicDataTable, type ApiColumn } from "@/components/shared/dynamic-data-table"
import { EditHostelRoomDialog } from "@/components/hostel/edit-room-dialog"
import { DeleteHostelRoomDialog } from "@/components/hostel/delete-room-dialog"
import { useHostelRooms, useHostelBlocks, useHostelFloors, useHostelRoomTypes } from "@/hooks/use-hostel"
import { usePermission } from "@/hooks/use-permission"
import { unwrapList, type HostelBlock, type HostelFloor, type HostelRoom, type HostelRoomType } from "@/lib/api/hostel"

const apiColumns: ApiColumn[] = [
  { field: "roomNumber", headerName: "Room" },
  { field: "type", headerName: "Type" },
  { field: "location", headerName: "Block / Floor" },
  { field: "occupancy", headerName: "Occupancy" },
  { field: "status", headerName: "Status" },
]

export default function HostelRoomsPage() {
  const canManage = usePermission("hostel:manage")
  const [blockFilter, setBlockFilter] = useState("all")
  const [floorFilter, setFloorFilter] = useState("all")
  const [typeFilter, setTypeFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("active")
  const [editRoom, setEditRoom] = useState<HostelRoom | null>(null)
  const [deleteRoom, setDeleteRoom] = useState<HostelRoom | null>(null)

  const blocks = useHostelBlocks()
  const floors = useHostelFloors(blockFilter !== "all" ? blockFilter : undefined)
  const types = useHostelRoomTypes()
  const { data, isLoading } = useHostelRooms({
    floorId: floorFilter !== "all" ? floorFilter : undefined,
    roomTypeId: typeFilter !== "all" ? typeFilter : undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
  })

  const rooms = unwrapList<HostelRoom>(data)
  const blockList = unwrapList<HostelBlock>(blocks.data)
  const floorList = unwrapList<HostelFloor>(floors.data)
  const typeList = unwrapList<HostelRoomType>(types.data)

  const visibleRooms = useMemo(() => {
    if (blockFilter === "all" || floorFilter !== "all") return rooms
    return rooms.filter((room) => room.floor?.block?.id === blockFilter)
  }, [blockFilter, floorFilter, rooms])

  const renderCell = ({ row, field }: { row: HostelRoom; field: string; value: unknown }) => {
    const occupied = row._count?.studentAllocations ?? 0
    if (field === "roomNumber") {
      return (
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <DoorOpen className="h-5 w-5 text-primary" />
          </div>
          <p className="font-medium">{row.roomNumber}</p>
        </div>
      )
    }
    if (field === "type") return row.roomType?.name || "—"
    if (field === "location") {
      return (
        <span className="text-sm text-muted-foreground">
          {row.floor?.block?.name || "—"} / Floor {row.floor?.floorNumber ?? "—"}
        </span>
      )
    }
    if (field === "occupancy") {
      return (
        <Badge variant={occupied >= row.capacity ? "destructive" : "outline"}>
          {occupied}/{row.capacity}
        </Badge>
      )
    }
    if (field === "status") {
      return <Badge variant={row.status === "active" ? "secondary" : "outline"} className="capitalize">{row.status}</Badge>
    }
    return undefined
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <Breadcrumbs items={[{ label: "Hostel", href: "/hostel/blocks" }, { label: "Rooms" }]} />
      <PageHeader title="Hostel Rooms" description="Occupancy across blocks. Add rooms from a block’s floor list." />

      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label>Block</Label>
              <Select value={blockFilter} onValueChange={(value) => { setBlockFilter(value); setFloorFilter("all") }}>
                <SelectTrigger><SelectValue placeholder="All blocks" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All blocks</SelectItem>
                  {blockList.map((block) => <SelectItem key={block.id} value={block.id}>{block.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Floor</Label>
              <Select value={floorFilter} onValueChange={setFloorFilter} disabled={blockFilter === "all"}>
                <SelectTrigger><SelectValue placeholder={blockFilter === "all" ? "Pick a block first" : "All floors"} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All floors</SelectItem>
                  {floorList.map((floor) => (
                    <SelectItem key={floor.id} value={floor.id}>
                      Floor {floor.floorNumber}{floor.name ? ` · ${floor.name}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Room type</Label>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger><SelectValue placeholder="All types" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  {typeList.map((type) => <SelectItem key={type.id} value={type.id}>{type.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="all">All</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {!isLoading && visibleRooms.length === 0 ? (
        <EmptyState icon={DoorOpen} title="No rooms found" description="Try another filter, or add rooms from a hostel block." />
      ) : (
        <DynamicDataTable
          data={visibleRooms}
          apiColumns={apiColumns}
          renderCell={renderCell}
          renderActions={canManage ? (row) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreHorizontal className="h-4 w-4" />
                  <span className="sr-only">Open menu</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setEditRoom(row)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeleteRoom(row)}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : undefined}
          isLoading={isLoading}
          searchPlaceholder="Search rooms..."
          idField="id"
        />
      )}

      <EditHostelRoomDialog open={Boolean(editRoom)} onOpenChange={(open) => { if (!open) setEditRoom(null) }} room={editRoom} />
      <DeleteHostelRoomDialog open={Boolean(deleteRoom)} onOpenChange={(open) => { if (!open) setDeleteRoom(null) }} room={deleteRoom} />
    </motion.div>
  )
}
