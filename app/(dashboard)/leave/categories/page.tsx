"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { motion } from "framer-motion"
import {
  CalendarDays,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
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
import { toast } from "@/components/ui/sonner"
import { cn } from "@/lib/utils"
import * as leaveApi from "@/lib/api/leave"
import type { LeaveCategory } from "@/lib/api/leave"

type ApplicantFilter = "all" | "student" | "employee"

const STUDENT_APPROVAL_OPTIONS = [
  { value: "none", label: "No approval required" },
  { value: "section_incharge", label: "Class teacher / Section in-charge" },
  { value: "principal", label: "Principal" },
  { value: "admin", label: "Admin" },
  { value: "section_incharge_then_admin", label: "Class teacher → Admin" },
  { value: "section_incharge_then_principal", label: "Class teacher → Principal" },
  { value: "principal_then_admin", label: "Principal → Admin" },
] as const

function approvalLabel(cat: LeaveCategory): string {
  if (cat.applicantType === "student") {
    const opt = STUDENT_APPROVAL_OPTIONS.find((o) => o.value === cat.studentApprovalMode)
    return opt?.label || cat.studentApprovalMode || "—"
  }
  return cat.requiresApproval ? "Required" : "Not required"
}

const emptyForm = {
  name: "",
  description: "",
  applicantType: "employee" as "student" | "employee",
  daysAllocated: "",
  isPaid: true,
  requiresApproval: true,
  allowHalfDay: false,
  studentApprovalMode: "section_incharge" as string,
}

export default function LeaveCategoriesPage() {
  const [categories, setCategories] = useState<LeaveCategory[]>([])
  const [loading, setLoading] = useState(false)
  const [typeFilter, setTypeFilter] = useState<ApplicantFilter>("all")
  const [editing, setEditing] = useState<LeaveCategory | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const fetchCategories = useCallback(async () => {
    setLoading(true)
    try {
      const data = await leaveApi.getLeaveCategories()
      setCategories(data)
    } catch (e: any) {
      toast.error(e?.message || "Failed to load categories")
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchCategories()
  }, [fetchCategories])

  const filtered = useMemo(() => {
    if (typeFilter === "all") return categories
    return categories.filter((c) => c.applicantType === typeFilter)
  }, [categories, typeFilter])

  const openNew = (type: "student" | "employee" = "employee") => {
    setEditing(null)
    setForm({ ...emptyForm, applicantType: type })
    setDialogOpen(true)
  }

  const openEdit = (cat: LeaveCategory) => {
    setEditing(cat)
    setForm({
      name: cat.name,
      description: cat.description || "",
      applicantType: cat.applicantType,
      daysAllocated: cat.daysAllocated?.toString() || "",
      isPaid: cat.isPaid,
      requiresApproval: cat.requiresApproval,
      allowHalfDay: cat.allowHalfDay,
      studentApprovalMode: cat.studentApprovalMode || "section_incharge",
    })
    setDialogOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const isStudent = form.applicantType === "student"
      const payload: Partial<LeaveCategory> = {
        name: form.name.trim(),
        description: form.description || null,
        applicantType: form.applicantType,
        isActive: true,
        allowHalfDay: form.allowHalfDay,
        daysAllocated: isStudent
          ? null
          : form.daysAllocated
            ? Number(form.daysAllocated)
            : null,
        isPaid: isStudent ? false : form.isPaid,
        requiresApproval: isStudent
          ? form.studentApprovalMode !== "none"
          : form.requiresApproval,
        studentApprovalMode: isStudent ? form.studentApprovalMode : null,
      }

      if (editing) {
        await leaveApi.updateLeaveCategory(editing.id, payload)
        toast.success("Category updated")
      } else {
        await leaveApi.createLeaveCategory(payload)
        toast.success("Category created")
      }
      setDialogOpen(false)
      setEditing(null)
      setForm(emptyForm)
      fetchCategories()
    } catch (err: any) {
      toast.error(err?.message || "Failed to save category")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (cat: LeaveCategory) => {
    if (!confirm(`Delete leave category "${cat.name}"?`)) return
    try {
      await leaveApi.deleteLeaveCategory(cat.id)
      toast.success("Category deleted")
      fetchCategories()
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete category")
    }
  }

  const handleBulkDelete = async (rows: LeaveCategory[]) => {
    try {
      await Promise.all(rows.map((r) => leaveApi.deleteLeaveCategory(r.id)))
      toast.success(`Deleted ${rows.length} categor${rows.length === 1 ? "y" : "ies"}`)
      fetchCategories()
    } catch {
      toast.error("Failed to delete some categories")
    }
  }

  const columns = [
    { field: "name", headerName: "Name" },
    { field: "applicantType", headerName: "Type" },
    { field: "description", headerName: "Description" },
    { field: "daysAllocated", headerName: "Days" },
    { field: "approval", headerName: "Approval" },
    { field: "allowHalfDay", headerName: "Half day" },
  ]

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Leave", href: "/leave" },
          { label: "Categories" },
        ]}
      />
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Leave Categories"
          description="Student and staff leave types are managed separately with their own approval rules"
        >
          <Button variant="outline" onClick={() => openNew("student")}>
            <Plus className="mr-2 h-4 w-4" />
            Student leave
          </Button>
          <Button onClick={() => openNew("employee")}>
            <Plus className="mr-2 h-4 w-4" />
            Staff leave
          </Button>
        </PageHeader>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { value: "all" as const, label: "All" },
              { value: "student" as const, label: "Student" },
              { value: "employee" as const, label: "Staff" },
            ]
          ).map((opt) => (
            <Button
              key={opt.value}
              type="button"
              size="sm"
              variant={typeFilter === opt.value ? "default" : "outline"}
              onClick={() => setTypeFilter(opt.value)}
            >
              {opt.label}
              <span className="ml-1.5 text-xs opacity-70">
                (
                {opt.value === "all"
                  ? categories.length
                  : categories.filter((c) => c.applicantType === opt.value).length}
                )
              </span>
            </Button>
          ))}
        </div>

        <DynamicDataTable
          data={filtered}
          apiColumns={columns}
          isLoading={loading}
          idField="id"
          searchPlaceholder="Search leave categories..."
          onBulkDelete={handleBulkDelete}
          renderCell={({ row, field }: { row: LeaveCategory; field: string; value: unknown }) => {
            if (field === "name") {
              return (
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10">
                    <CalendarDays className="h-4 w-4 text-primary" />
                  </div>
                  <span className="font-medium">{row.name}</span>
                </div>
              )
            }
            if (field === "applicantType") {
              return (
                <Badge
                  variant="secondary"
                  className={cn(
                    row.applicantType === "student"
                      ? "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400"
                      : "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400",
                  )}
                >
                  {row.applicantType === "student" ? "Student" : "Staff"}
                </Badge>
              )
            }
            if (field === "description") {
              return (
                <span className="text-sm text-muted-foreground line-clamp-1">
                  {row.description || "—"}
                </span>
              )
            }
            if (field === "daysAllocated") {
              return (
                <span className="text-sm text-muted-foreground">
                  {row.applicantType === "employee" ? row.daysAllocated ?? "—" : "—"}
                </span>
              )
            }
            if (field === "approval") {
              return <span className="text-sm text-muted-foreground">{approvalLabel(row)}</span>
            }
            if (field === "allowHalfDay") {
              return (
                <Badge variant={row.allowHalfDay ? "default" : "secondary"}>
                  {row.allowHalfDay ? "Yes" : "No"}
                </Badge>
              )
            }
            return undefined
          }}
          renderActions={(row: LeaveCategory) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => openEdit(row)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => handleDelete(row)}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />
      </motion.div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit leave category" : "New leave category"}
            </DialogTitle>
            <DialogDescription>
              {form.applicantType === "student"
                ? "Configure a student leave type and who must approve it."
                : "Configure a staff leave type, allocation, and approval."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {!editing && (
              <div className="space-y-2">
                <Label>Leave for</Label>
                <select
                  value={form.applicantType}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      applicantType: e.target.value as "student" | "employee",
                    })
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="student">Student</option>
                  <option value="employee">Staff / Employee</option>
                </select>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="leave-cat-name">Name</Label>
              <Input
                id="leave-cat-name"
                value={form.name}
                maxLength={80}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="leave-cat-desc">Description</Label>
              <Input
                id="leave-cat-desc"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            {form.applicantType === "student" ? (
              <div className="space-y-2">
                <Label>Requires approval</Label>
                <select
                  value={form.studentApprovalMode}
                  onChange={(e) =>
                    setForm({ ...form, studentApprovalMode: e.target.value })
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {STUDENT_APPROVAL_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  Who must approve when a parent applies for this leave type
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="leave-cat-days">Days allocated (per year)</Label>
                  <Input
                    id="leave-cat-days"
                    type="number"
                    value={form.daysAllocated}
                    onChange={(e) => setForm({ ...form, daysAllocated: e.target.value })}
                  />
                </div>
                <div className="flex flex-wrap gap-6">
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={form.isPaid}
                      onCheckedChange={(v) => setForm({ ...form, isPaid: v === true })}
                    />
                    Paid
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={form.requiresApproval}
                      onCheckedChange={(v) =>
                        setForm({ ...form, requiresApproval: v === true })
                      }
                    />
                    Requires approval
                  </label>
                </div>
              </>
            )}

            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={form.allowHalfDay}
                onCheckedChange={(v) => setForm({ ...form, allowHalfDay: v === true })}
              />
              Allow half day
            </label>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : editing ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
