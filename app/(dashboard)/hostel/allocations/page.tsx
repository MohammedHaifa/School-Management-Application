"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { GraduationCap, Plus, Pencil, Loader2, LogOut, MoreHorizontal } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DynamicDataTable, type ApiColumn } from "@/components/shared/dynamic-data-table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  useHostelAllocations,
  useUpdateHostelAllocation,
  useDeleteHostelAllocation,
  useHostelRooms,
  useHostelSections,
  useHostelBlocks,
  useHostelFloors,
  useHostelFeePreview,
} from "@/hooks/use-hostel"
import { HostelFeeConfirmDialog, HostelFeeQuoteCard } from "@/components/hostel/hostel-fee-quote"
import { toast } from "@/components/ui/sonner"
import { useAcademicYears } from "@/hooks/use-academic-years"
import { usePermission } from "@/hooks/use-permission"
import { unwrapList, type StudentHostelAllocation } from "@/lib/api/hostel"

const asList = unwrapList

const apiColumns: ApiColumn[] = [
  { field: "student", headerName: "Student" },
  { field: "class", headerName: "Class" },
  { field: "room", headerName: "Room" },
  { field: "section", headerName: "Hostel section" },
  { field: "year", headerName: "Academic year" },
  { field: "assignmentStatus", headerName: "Assignment Status" },
  { field: "pocketMoney", headerName: "Pocket money" },
]

function sectionLabel(allocation: StudentHostelAllocation) {
  return allocation.section?.section?.sectionName || allocation.section?.sectionName || "—"
}

export default function HostelAllocationsPage() {
  const router = useRouter()
  const canAllocate = usePermission("hostel:allocate")
  const [statusFilter, setStatusFilter] = useState("all")
  const [yearFilter, setYearFilter] = useState("active-year")
  const academicYears = useAcademicYears()
  const yearList = asList<{ id: string; name: string; status: string }>(academicYears.data)
  const activeYear = yearList.find((year) => year.status === "active") || null
  const selectedYearId = yearFilter === "active-year" ? activeYear?.id : yearFilter === "all" ? undefined : yearFilter

  const { data, isLoading } = useHostelAllocations({
    assignmentStatus: statusFilter === "all" ? undefined : statusFilter,
    academicYearId: selectedYearId,
  })
  const blocks = useHostelBlocks()
  const sections = useHostelSections()
  const update = useUpdateHostelAllocation()
  const checkout = useDeleteHostelAllocation()

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editItem, setEditItem] = useState<StudentHostelAllocation | null>(null)
  const [checkoutItem, setCheckoutItem] = useState<StudentHostelAllocation | null>(null)
  const [formBlockId, setFormBlockId] = useState("")
  const [formFloorId, setFormFloorId] = useState("")
  const [formRoomId, setFormRoomId] = useState("")
  const [formSectionId, setFormSectionId] = useState("")
  const [confirmFeeOpen, setConfirmFeeOpen] = useState(false)

  const floors = useHostelFloors(formBlockId || undefined)
  const rooms = useHostelRooms(formFloorId ? { floorId: formFloorId } : undefined)

  const allocations = asList<StudentHostelAllocation>(data)
  const blockList = asList<{ id: string; name: string }>(blocks.data)
  const floorList = asList<{ id: string; floorNumber: number; name?: string | null; _count?: { rooms: number } }>(floors.data)
  const { data: feePreview, isFetching: feePreviewLoading } = useHostelFeePreview(
    { enrollmentId: editItem?.enrollmentId, roomId: formRoomId || undefined },
    isFormOpen && Boolean(formRoomId || editItem?.enrollmentId),
  )

  const roomList = asList<{
    id: string
    roomNumber: string
    capacity: number
    roomType?: { name: string }
    _count?: { studentAllocations: number }
  }>(rooms.data)
  const sectionList = asList<{ id: string; section?: { sectionName?: string } }>(sections.data)

  const allocateHref = (row?: StudentHostelAllocation) => {
    const params = new URLSearchParams()
    if (row?.enrollmentId) params.set("enrollmentId", row.enrollmentId)
    if (row?.enrollment?.section?.id) params.set("sectionId", row.enrollment.section.id)
    if (row?.enrollment?.grade?.id) params.set("gradeId", row.enrollment.grade.id)
    const qs = params.toString()
    return qs ? `/hostel/allocations/create?${qs}` : "/hostel/allocations/create"
  }

  const toastHostelFee = (payload: { data?: StudentHostelAllocation } | StudentHostelAllocation | undefined) => {
    const allocation = payload && "data" in (payload as object) ? (payload as { data?: StudentHostelAllocation }).data : (payload as StudentHostelAllocation | undefined)
    const hostelFee = allocation?.hostelFee
    if (hostelFee?.applyError) {
      toast.error(hostelFee.applyError)
    } else if (hostelFee?.applied && hostelFee.newAmount != null) {
      toast.success(`Hostel fee set to ₹${Number(hostelFee.newAmount).toLocaleString("en-IN")}`)
    }
  }

  const saveTransfer = async (applyHostelFee: boolean) => {
    if (!editItem) return
    try {
      const result = await update.mutateAsync({
        id: editItem.id,
        data: { roomId: formRoomId || undefined, sectionId: formSectionId || null, applyHostelFee },
      })
      toastHostelFee(result)
      setConfirmFeeOpen(false)
      setIsFormOpen(false)
    } catch {
      // hook toasts the failure
    }
  }

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!editItem) return
    if (feePreview?.willChange && feePreview.amount != null) {
      setConfirmFeeOpen(true)
      return
    }
    await saveTransfer(false)
  }

  const openEdit = (allocation: StudentHostelAllocation) => {
    setEditItem(allocation)
    setFormBlockId(allocation.room?.floor?.block?.id || "")
    setFormFloorId(allocation.room?.floor?.id || "")
    setFormRoomId(allocation.roomId || "")
    setFormSectionId(allocation.sectionId || "")
    setIsFormOpen(true)
  }

  const roomOptions = useMemo(
    () =>
      roomList.map((room) => {
        const occupied = room._count?.studentAllocations ?? 0
        const full = occupied >= room.capacity && room.id !== formRoomId
        return { ...room, occupied, full }
      }),
    [formRoomId, roomList],
  )

  const renderCell = ({ row, field }: { row: StudentHostelAllocation; field: string; value: unknown }) => {
    if (field === "student") {
      return (
        <p className="font-medium">
          {row.enrollment?.student?.firstName} {row.enrollment?.student?.lastName}
        </p>
      )
    }
    if (field === "class") {
      return (
        <span className="text-sm text-muted-foreground">
          {row.enrollment?.grade?.gradeName} {row.enrollment?.section?.sectionName}
        </span>
      )
    }
    if (field === "room") {
      if (!row.room?.roomNumber) return <span className="text-muted-foreground">—</span>
      return (
        <span>
          {row.room?.floor?.block?.name ? `${row.room.floor.block.name} · ` : ""}
          {row.room?.roomNumber} ({row.room?.roomType?.name})
        </span>
      )
    }
    if (field === "section") return row.room ? sectionLabel(row) : "—"
    if (field === "year") return <span className="text-sm text-muted-foreground">{row.academicYear?.name || "—"}</span>
    if (field === "assignmentStatus") {
      const assigned = row.assignmentStatus === "assigned"
      return (
        <Badge variant={assigned ? "default" : "secondary"}>
          {assigned ? "Assigned" : "Unassigned"}
        </Badge>
      )
    }
    if (field === "pocketMoney") {
      const pocket = row.pocketMoney
      if (!pocket || pocket.balance <= 0) {
        return (
          <div>
            <Badge variant="secondary">₹0</Badge>
            <p className="text-xs text-muted-foreground">needs deposit</p>
          </div>
        )
      }
      return (
        <div>
          <span className="font-medium tabular-nums">₹{Number(pocket.balance).toLocaleString("en-IN")}</span>
          {pocket.lastDisbursedAt ? (
            <p className="text-xs text-muted-foreground">
              last ₹{Number(pocket.lastDisbursedAmount || 0).toLocaleString("en-IN")}
            </p>
          ) : null}
        </div>
      )
    }
    return undefined
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <Breadcrumbs items={[{ label: "Hostel", href: "/hostel/blocks" }, { label: "Allocations" }]} />
      <PageHeader
        title="Student Allocations"
        description="Students who opted in as hostelers. Assign a room here; unassigned means no room yet."
      >
        {canAllocate ? (
          <Button asChild>
            <Link href="/hostel/allocations/create">
              <Plus className="mr-2 h-4 w-4" /> Allocate Student
            </Link>
          </Button>
        ) : null}
      </PageHeader>

      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Assignment status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All hostelers</SelectItem>
                  <SelectItem value="assigned">Assigned</SelectItem>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Academic year</Label>
              <Select value={yearFilter} onValueChange={setYearFilter}>
                <SelectTrigger><SelectValue placeholder="Academic year" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active-year">{activeYear ? `Current · ${activeYear.name}` : "Current year"}</SelectItem>
                  <SelectItem value="all">All years</SelectItem>
                  {yearList.map((year) => (
                    <SelectItem key={year.id} value={year.id}>{year.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {!isLoading && allocations.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title={statusFilter === "unassigned" ? "No unassigned hostelers" : statusFilter === "assigned" ? "No assigned hostelers" : "No hostelers yet"}
          description="Students marked Hosteler at onboarding appear here. Allocate a room when ready."
          action={canAllocate ? { label: "Allocate Student", onClick: () => router.push("/hostel/allocations/create") } : undefined}
        />
      ) : (
        <DynamicDataTable
          data={allocations}
          apiColumns={apiColumns}
          renderCell={renderCell}
          renderActions={canAllocate ? (row) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {row.allocationId ? (
                  <>
                    <DropdownMenuItem onClick={() => openEdit(row)}>
                      <Pencil className="mr-2 h-4 w-4" />
                      Transfer room
                    </DropdownMenuItem>
                    {row.assignmentStatus === "assigned" ? (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setCheckoutItem(row)}>
                          <LogOut className="mr-2 h-4 w-4" />
                          Check out
                        </DropdownMenuItem>
                      </>
                    ) : null}
                  </>
                ) : (
                  <DropdownMenuItem onClick={() => router.push(allocateHref(row))}>
                    <Plus className="mr-2 h-4 w-4" />
                    Allocate room
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : undefined}
          isLoading={isLoading}
          searchPlaceholder="Search hostelers..."
          idField="enrollmentId"
        />
      )}

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-[520px]">
          <form onSubmit={handleSave}>
            <DialogHeader>
              <DialogTitle>Transfer room</DialogTitle>
              <DialogDescription>
                Move this student to another room. A different room type can update their Hostel fee.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <p className="text-sm text-muted-foreground">
                {editItem?.enrollment?.student?.firstName} {editItem?.enrollment?.student?.lastName}
              </p>
              <div className="space-y-2">
                <Label>Hostel block *</Label>
                <Select value={formBlockId} onValueChange={(value) => { setFormBlockId(value); setFormFloorId(""); setFormRoomId("") }}>
                  <SelectTrigger><SelectValue placeholder="Select block" /></SelectTrigger>
                  <SelectContent>
                    {blockList.map((block) => <SelectItem key={block.id} value={block.id}>{block.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Floor *</Label>
                <Select value={formFloorId} onValueChange={(value) => { setFormFloorId(value); setFormRoomId("") }} disabled={!formBlockId}>
                  <SelectTrigger><SelectValue placeholder="Select floor" /></SelectTrigger>
                  <SelectContent>
                    {floorList.map((floor) => (
                      <SelectItem key={floor.id} value={floor.id}>
                        Floor {floor.floorNumber}{floor.name ? ` · ${floor.name}` : ""} ({floor._count?.rooms ?? 0} rooms)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Room *</Label>
                <Select value={formRoomId} onValueChange={setFormRoomId} disabled={!formFloorId}>
                  <SelectTrigger><SelectValue placeholder="Select room" /></SelectTrigger>
                  <SelectContent>
                    {roomOptions.map((room) => (
                      <SelectItem key={room.id} value={room.id} disabled={room.full}>
                        {room.roomNumber} ({room.roomType?.name}) — {room.occupied}/{room.capacity}
                        {room.full ? " · full" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Hostel section</Label>
                <Select value={formSectionId || "__auto"} onValueChange={(value) => setFormSectionId(value === "__auto" ? "" : value)}>
                  <SelectTrigger><SelectValue placeholder="Auto from room if mapped" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__auto">Auto from room if mapped</SelectItem>
                    {sectionList.map((section) => (
                      <SelectItem key={section.id} value={section.id}>
                        {section.section?.sectionName || "Section"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <HostelFeeQuoteCard preview={feePreview} isLoading={feePreviewLoading} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsFormOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={update.isPending || !formRoomId}>
                {update.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save transfer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <HostelFeeConfirmDialog
        open={confirmFeeOpen}
        onOpenChange={setConfirmFeeOpen}
        preview={feePreview}
        pending={update.isPending}
        onKeep={() => void saveTransfer(false)}
        onApply={() => void saveTransfer(true)}
      />

      <Dialog open={Boolean(checkoutItem)} onOpenChange={(open) => { if (!open) setCheckoutItem(null) }}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Check out student</DialogTitle>
            <DialogDescription>
              Check out <strong>{checkoutItem?.enrollment?.student?.firstName} {checkoutItem?.enrollment?.student?.lastName}</strong> from {checkoutItem?.room?.roomNumber}? They can be allocated again this year.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCheckoutItem(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() =>
                checkoutItem?.allocationId &&
                checkout.mutate(checkoutItem.allocationId, { onSuccess: () => setCheckoutItem(null) })
              }
            >
              {checkout.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Check out
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  )
}
