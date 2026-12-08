"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Layers, Plus, MoreHorizontal, Pencil, Trash2, DoorOpen, ArrowLeft, Users, BedDouble } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useHostelBlock } from "@/hooks/use-hostel"
import { usePermission } from "@/hooks/use-permission"
import { CreateHostelFloorDialog } from "@/components/hostel/create-floor-dialog"
import { EditHostelFloorDialog } from "@/components/hostel/edit-floor-dialog"
import { DeleteHostelFloorDialog } from "@/components/hostel/delete-floor-dialog"
import { CreateHostelRoomDialog } from "@/components/hostel/create-room-dialog"
import { EditHostelRoomDialog } from "@/components/hostel/edit-room-dialog"
import { DeleteHostelRoomDialog } from "@/components/hostel/delete-room-dialog"
import type { HostelFloor, HostelRoom } from "@/lib/api/hostel"

const GENDER_LABELS: Record<string, string> = {
  Male: "Boys",
  Female: "Girls",
  Other: "Common",
}

export default function HostelBlockDetailPage() {
  const { blockId } = useParams<{ blockId: string }>()
  const router = useRouter()
  const { data, isLoading } = useHostelBlock(blockId)
  const canManage = usePermission("hostel:manage")
  const block = (data?.data || data) as any

  const [isCreateFloorOpen, setIsCreateFloorOpen] = useState(false)
  const [isEditFloorOpen, setIsEditFloorOpen] = useState(false)
  const [isDeleteFloorOpen, setIsDeleteFloorOpen] = useState(false)
  const [selectedFloor, setSelectedFloor] = useState<HostelFloor | null>(null)
  const [isCreateRoomOpen, setIsCreateRoomOpen] = useState(false)
  const [isEditRoomOpen, setIsEditRoomOpen] = useState(false)
  const [isDeleteRoomOpen, setIsDeleteRoomOpen] = useState(false)
  const [selectedRoom, setSelectedRoom] = useState<HostelRoom | null>(null)
  const [selectedFloorId, setSelectedFloorId] = useState("")

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
      </div>
    )
  }

  if (!block || !block.id) {
    return (
      <div className="space-y-6">
        <Breadcrumbs items={[{ label: "Hostel Blocks", href: "/hostel/blocks" }, { label: "Block" }]} />
        <Button variant="ghost" onClick={() => router.push("/hostel/blocks")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Blocks
        </Button>
        <p className="text-muted-foreground">Block not found.</p>
      </div>
    )
  }

  const floors: HostelFloor[] = block.floors || []
  const totalRooms = floors.reduce((sum, floor) => sum + (floor.rooms?.length || 0), 0)
  const totalCapacity = floors.reduce(
    (sum, floor) => sum + (floor.rooms || []).reduce((inner, room) => inner + (room.capacity || 0), 0),
    0,
  )
  const occupied = floors.reduce(
    (sum, floor) => sum + (floor.rooms || []).reduce((inner, room) => inner + (room._count?.studentAllocations || 0), 0),
    0,
  )

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <Breadcrumbs items={[{ label: "Hostel Blocks", href: "/hostel/blocks" }, { label: block.name }]} />
      <Button variant="ghost" size="sm" onClick={() => router.push("/hostel/blocks")}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back to Blocks
      </Button>
      <PageHeader
        title={block.name}
        description={block.description || (block.code ? `Code: ${block.code}` : "Hostel block")}
      >
        {canManage ? (
          <Button onClick={() => setIsCreateFloorOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Floor
          </Button>
        ) : null}
      </PageHeader>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Floors</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-primary" />
              <span className="text-2xl font-bold">{floors.length}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Rooms</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <DoorOpen className="h-5 w-5 text-primary" />
              <span className="text-2xl font-bold">{totalRooms}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Occupancy</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <BedDouble className="h-5 w-5 text-primary" />
              <span className="text-2xl font-bold">{occupied}/{totalCapacity || 0}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Staff</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              <span className="text-2xl font-bold">{block.staffAssignments?.length || 0}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {floors.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Layers className="mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-lg font-medium">No floors yet</p>
            <p className="mb-4 text-sm text-muted-foreground">Add floors to this block to start organizing rooms.</p>
            {canManage ? (
              <Button onClick={() => setIsCreateFloorOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Floor
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {floors.map((floor) => (
            <motion.div key={floor.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                        <Layers className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <CardTitle className="text-base">
                          Floor {floor.floorNumber}
                          {floor.name ? <span className="font-normal text-muted-foreground"> - {floor.name}</span> : null}
                        </CardTitle>
                        <p className="text-sm text-muted-foreground">
                          {floor.rooms?.length ?? floor._count?.rooms ?? 0} room
                          {(floor.rooms?.length ?? floor._count?.rooms ?? 0) !== 1 ? "s" : ""}
                          {floor.gender ? ` · ${GENDER_LABELS[floor.gender] || floor.gender}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {canManage ? (
                        <Button variant="outline" size="sm" onClick={() => { setSelectedFloorId(floor.id); setIsCreateRoomOpen(true) }}>
                          <Plus className="mr-1 h-3.5 w-3.5" />
                          Add Room
                        </Button>
                      ) : null}
                      {canManage ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => { setSelectedFloor(floor); setIsEditFloorOpen(true) }}>
                              <Pencil className="mr-2 h-4 w-4" />
                              Edit Floor
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => { setSelectedFloor(floor); setIsDeleteFloorOpen(true) }}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete Floor
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : null}
                    </div>
                  </div>
                </CardHeader>
                {floor.rooms && floor.rooms.length > 0 ? (
                  <CardContent>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {floor.rooms.map((room) => {
                        const used = room._count?.studentAllocations ?? 0
                        return (
                          <div key={room.id} className="group relative rounded-lg border bg-card p-3 transition-all hover:shadow-md">
                            <div className="flex items-start justify-between">
                              <div className="flex min-w-0 items-center gap-2">
                                <DoorOpen className="h-4 w-4 shrink-0 text-primary" />
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-medium">{room.roomNumber}</p>
                                  <p className="truncate text-xs text-muted-foreground">{room.roomType?.name || "Room"}</p>
                                </div>
                              </div>
                              {canManage ? (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 transition-opacity group-hover:opacity-100">
                                      <MoreHorizontal className="h-3 w-3" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => { setSelectedRoom(room); setIsEditRoomOpen(true) }}>
                                      <Pencil className="mr-2 h-4 w-4" />
                                      Edit
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      className="text-destructive focus:text-destructive"
                                      onClick={() => { setSelectedRoom(room); setIsDeleteRoomOpen(true) }}
                                    >
                                      <Trash2 className="mr-2 h-4 w-4" />
                                      Delete
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              ) : null}
                            </div>
                            <div className="mt-2 flex items-center gap-2">
                              <Badge variant={used >= room.capacity ? "destructive" : "secondary"} className="text-xs">
                                {used}/{room.capacity} occupied
                              </Badge>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </CardContent>
                ) : (
                  <CardContent>
                    <div className="flex flex-col items-center justify-center py-6 text-center">
                      <DoorOpen className="mb-2 h-8 w-8 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">No rooms on this floor</p>
                      {canManage ? (
                        <Button variant="link" size="sm" onClick={() => { setSelectedFloorId(floor.id); setIsCreateRoomOpen(true) }}>
                          Add Room
                        </Button>
                      ) : null}
                    </div>
                  </CardContent>
                )}
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <CreateHostelFloorDialog open={isCreateFloorOpen} onOpenChange={setIsCreateFloorOpen} blockId={blockId} />
      <EditHostelFloorDialog open={isEditFloorOpen} onOpenChange={setIsEditFloorOpen} floor={selectedFloor} />
      <DeleteHostelFloorDialog open={isDeleteFloorOpen} onOpenChange={setIsDeleteFloorOpen} floor={selectedFloor} />
      <CreateHostelRoomDialog open={isCreateRoomOpen} onOpenChange={setIsCreateRoomOpen} floorId={selectedFloorId} />
      <EditHostelRoomDialog open={isEditRoomOpen} onOpenChange={setIsEditRoomOpen} room={selectedRoom} />
      <DeleteHostelRoomDialog open={isDeleteRoomOpen} onOpenChange={setIsDeleteRoomOpen} room={selectedRoom} />
    </motion.div>
  )
}
