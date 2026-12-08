"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Users, Plus, Pencil, Trash2, Loader2, MoreHorizontal } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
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
import { useHostelStaff, useAssignHostelStaff, useUpdateHostelStaff, useDeleteHostelStaff, useHostelBlocks } from "@/hooks/use-hostel"
import { useTeachers } from "@/hooks/use-teachers"
import { usePermission } from "@/hooks/use-permission"
import { unwrapList, type HostelBlock, type HostelStaffAssignment } from "@/lib/api/hostel"

const ROLE_LABELS: Record<string, string> = { warden: "Warden", in_charge: "In-Charge", cook: "Cook", mate: "Mate", cleaner: "Cleaner", other: "Other" }

const apiColumns: ApiColumn[] = [
  { field: "staff", headerName: "Staff" },
  { field: "block", headerName: "Block" },
  { field: "role", headerName: "Role" },
  { field: "fromDate", headerName: "From" },
  { field: "status", headerName: "Status" },
]

export default function HostelStaffPage() {
  const [blockFilter, setBlockFilter] = useState("all")
  const { data, isLoading } = useHostelStaff(blockFilter !== "all" ? blockFilter : undefined)
  const blocks = useHostelBlocks()
  const teachers = useTeachers()
  const assign = useAssignHostelStaff()
  const update = useUpdateHostelStaff()
  const del = useDeleteHostelStaff()
  const canAssign = usePermission("hostel:assign-staff")

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editItem, setEditItem] = useState<HostelStaffAssignment | null>(null)
  const [deleteItem, setDeleteItem] = useState<HostelStaffAssignment | null>(null)
  const [formBlockId, setFormBlockId] = useState("")
  const [formTeacherId, setFormTeacherId] = useState("")
  const [formRole, setFormRole] = useState("warden")
  const [teacherSearch, setTeacherSearch] = useState("")
  const [showTeacherDropdown, setShowTeacherDropdown] = useState(false)

  const assignments = unwrapList<HostelStaffAssignment>(data)
  const blockList = unwrapList<HostelBlock>(blocks.data)
  const teacherList: any[] = Array.isArray((teachers as any)?.data?.data?.rows || (teachers as any)?.data?.data || (teachers as any)?.data)
    ? ((teachers as any)?.data?.data?.rows || (teachers as any)?.data?.data || (teachers as any)?.data)
    : []

  // Always array-safe teacher list
  const safeTeacherList: any[] = Array.isArray(teacherList) ? teacherList : []

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (editItem) {
      update.mutate({ id: editItem.id, data: { role: formRole } }, { onSuccess: () => setIsFormOpen(false) })
    } else {
      assign.mutate({ blockId: formBlockId, teacherId: formTeacherId, role: formRole as any }, { onSuccess: () => setIsFormOpen(false) })
    }
  }

  const openCreate = () => {
    setEditItem(null)
    setFormBlockId("")
    setFormTeacherId("")
    setFormRole("warden")
    setTeacherSearch("")
    setIsFormOpen(true)
  }

  const openEdit = (a: HostelStaffAssignment) => {
    setEditItem(a)
    setFormBlockId(a.blockId)
    setFormTeacherId(a.teacherId)
    setFormRole(a.role)
    setTeacherSearch(a.teacher?.fullName || "")
    setIsFormOpen(true)
  }

  const filteredTeachers = safeTeacherList.filter((t: any) =>
    !teacherSearch || t.fullName?.toLowerCase().includes(teacherSearch.toLowerCase())
  )

  const renderCell = ({ row, field }: { row: HostelStaffAssignment; field: string; value: unknown }) => {
    if (field === "staff") return <p className="font-medium">{row.teacher?.fullName}</p>
    if (field === "block") return row.block?.name
    if (field === "role") return <Badge variant="secondary" className="text-xs">{ROLE_LABELS[row.role] || row.role}</Badge>
    if (field === "fromDate") return <span className="text-sm text-muted-foreground">{new Date(row.fromDate).toLocaleDateString()}</span>
    if (field === "status") return <Badge variant={row.status === "active" ? "secondary" : "outline"} className="capitalize">{row.status}</Badge>
    return undefined
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <Breadcrumbs items={[{ label: "Hostel", href: "/hostel/blocks" }, { label: "Staff" }]} />
      <PageHeader title="Hostel Staff" description="Assign wardens, in-charges, cooks, and other staff to hostel blocks">
        {canAssign ? (
          <Button onClick={openCreate}><Plus className="mr-2 h-4 w-4" /> Assign Staff</Button>
        ) : null}
      </PageHeader>

      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Block</Label>
              <Select value={blockFilter} onValueChange={setBlockFilter}>
                <SelectTrigger><SelectValue placeholder="All blocks" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All blocks</SelectItem>
                  {blockList.map((block) => <SelectItem key={block.id} value={block.id}>{block.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {!isLoading && assignments.length === 0 ? (
        <EmptyState icon={Users} title="No staff assigned" description="Start by assigning staff to hostel blocks." action={canAssign ? { label: "Assign Staff", onClick: openCreate } : undefined} />
      ) : (
        <DynamicDataTable
          data={assignments}
          apiColumns={apiColumns}
          renderCell={renderCell}
          renderActions={canAssign ? (row) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => openEdit(row)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeleteItem(row)}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Remove
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : undefined}
          isLoading={isLoading}
          searchPlaceholder="Search staff..."
          idField="id"
        />
      )}

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <form onSubmit={handleSave}>
            <DialogHeader>
              <div className="flex items-center gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <Users className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <DialogTitle>{editItem ? "Edit" : "Assign"} Staff</DialogTitle>
                  <DialogDescription>{editItem ? "Update staff role" : "Assign a staff member to a hostel block"}</DialogDescription>
                </div>
              </div>
            </DialogHeader>
            <div className="space-y-4 py-4">
              {!editItem && (
                <div className="space-y-2">
                  <Label>Hostel Block <span className="text-destructive">*</span></Label>
                  <Select value={formBlockId} onValueChange={setFormBlockId} required>
                    <SelectTrigger><SelectValue placeholder="Select block" /></SelectTrigger>
                    <SelectContent>{blockList.map((b: any) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              )}

              {!editItem && (
                <div className="space-y-2 relative">
                  <Label>Staff Member <span className="text-destructive">*</span></Label>
                  <Input
                    placeholder="Search by name..."
                    value={teacherSearch}
                    onChange={(e) => { setTeacherSearch(e.target.value); setShowTeacherDropdown(true) }}
                    onFocus={() => setShowTeacherDropdown(true)}
                    onBlur={() => setTimeout(() => setShowTeacherDropdown(false), 200)}
                    required={!formTeacherId}
                  />
                  {showTeacherDropdown && filteredTeachers.length > 0 && (
                    <div className="absolute z-20 w-full mt-1 border rounded-md bg-popover shadow-md max-h-48 overflow-y-auto">
                      {filteredTeachers.map((t: any) => (
                        <div
                          key={t.id}
                          className={`px-3 py-2 text-sm cursor-pointer hover:bg-accent ${formTeacherId === t.id ? "bg-primary/10 font-medium" : ""}`}
                          onMouseDown={(e) => { e.preventDefault(); setFormTeacherId(t.id); setTeacherSearch(t.fullName || t.email || ""); setShowTeacherDropdown(false) }}
                        >
                          {t.fullName} — {t.employeeCode || t.email}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Label>Role <span className="text-destructive">*</span></Label>
                <Select value={formRole} onValueChange={setFormRole}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(ROLE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsFormOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={assign.isPending || update.isPending}>
                {assign.isPending || update.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {editItem ? "Save Changes" : "Assign Staff"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={!!deleteItem} onOpenChange={(v) => { if (!v) setDeleteItem(null) }}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Remove Staff</DialogTitle>
            <DialogDescription>
              Remove <strong>{deleteItem?.teacher?.fullName}</strong> from this block?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteItem(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteItem && del.mutate(deleteItem.id, { onSuccess: () => setDeleteItem(null) })}>
              {del.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  )
}