"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Tag, Plus, Pencil, Trash2, MoreHorizontal } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DynamicDataTable, type ApiColumn } from "@/components/shared/dynamic-data-table"
import { HostelRoomTypeDialog } from "@/components/hostel/room-type-dialog"
import { useHostelRoomTypes, useDeleteHostelRoomType } from "@/hooks/use-hostel"
import { usePermission } from "@/hooks/use-permission"
import { unwrapList, type HostelRoomType } from "@/lib/api/hostel"

const apiColumns: ApiColumn[] = [
  { field: "name", headerName: "Type" },
  { field: "defaultCapacity", headerName: "Default capacity" },
  { field: "amenities", headerName: "Amenities" },
  { field: "annualAmount", headerName: "Annual amount" },
  { field: "rooms", headerName: "Rooms" },
]

export default function HostelRoomTypesPage() {
  const { data, isLoading } = useHostelRoomTypes()
  const deleteType = useDeleteHostelRoomType()
  const canManage = usePermission("hostel:manage")
  const types = unwrapList<HostelRoomType>(data)
  const [formOpen, setFormOpen] = useState(false)
  const [editItem, setEditItem] = useState<HostelRoomType | null>(null)
  const [deleteItem, setDeleteItem] = useState<HostelRoomType | null>(null)

  const renderCell = ({ row, field }: { row: HostelRoomType; field: string; value: unknown }) => {
    if (field === "name") {
      return (
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <Tag className="h-5 w-5 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-medium">{row.name}</p>
            {row.description ? <p className="truncate text-xs text-muted-foreground">{row.description}</p> : null}
          </div>
        </div>
      )
    }
    if (field === "amenities") {
      const amenities = Array.isArray(row.amenities) ? row.amenities : []
      if (amenities.length === 0) return <span className="text-sm text-muted-foreground">—</span>
      return (
        <div className="flex flex-wrap gap-1">
          {amenities.map((item) => (
            <Badge key={item} variant="secondary" className="text-xs">{item}</Badge>
          ))}
        </div>
      )
    }
    if (field === "annualAmount") {
      if (row.annualAmount == null || row.annualAmount === "") {
        return <span className="text-sm text-muted-foreground">Not priced</span>
      }
      return <span className="tabular-nums">₹{Number(row.annualAmount).toLocaleString("en-IN")}</span>
    }
    if (field === "rooms") return <span>{row._count?.rooms ?? 0}</span>
    return undefined
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <Breadcrumbs items={[{ label: "Hostel", href: "/hostel/blocks" }, { label: "Room Types" }]} />
      <PageHeader title="Room Types" description="Shared room configurations used when adding hostel rooms">
        {canManage ? (
          <Button onClick={() => { setEditItem(null); setFormOpen(true) }}>
            <Plus className="mr-2 h-4 w-4" />
            Add Room Type
          </Button>
        ) : null}
      </PageHeader>

      {!isLoading && types.length === 0 ? (
        <EmptyState
          icon={Tag}
          title="No room types"
          description="Create your first hostel room type."
          action={canManage ? { label: "Add Room Type", onClick: () => { setEditItem(null); setFormOpen(true) } } : undefined}
        />
      ) : (
        <DynamicDataTable
          data={types}
          apiColumns={apiColumns}
          renderCell={renderCell}
          renderActions={canManage ? (row) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => { setEditItem(row); setFormOpen(true) }}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeleteItem(row)}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : undefined}
          isLoading={isLoading}
          searchPlaceholder="Search room types..."
          idField="id"
        />
      )}

      <HostelRoomTypeDialog open={formOpen} onOpenChange={setFormOpen} roomType={editItem} />
      <Dialog open={Boolean(deleteItem)} onOpenChange={(open) => { if (!open) setDeleteItem(null) }}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Delete room type</DialogTitle>
            <DialogDescription>Delete {deleteItem?.name}? This fails if rooms still use it.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteItem(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => deleteItem && deleteType.mutate(deleteItem.id, { onSuccess: () => setDeleteItem(null) })}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  )
}
