"use client"

import { useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Plus, GraduationCap, MoreHorizontal, Eye, Pencil, Trash2, Filter } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { ViewTeacherDialog } from "@/components/teachers/view-teacher-dialog"
import { DeleteTeacherDialog } from "@/components/teachers/delete-teacher-dialog"
import { useTeachers } from "@/hooks/use-teachers"
import type { Teacher } from "@/lib/api/teachers"
import { StaffStatusBadge } from "@/components/teachers/staff-status-badge"
import { InviteStaffButton } from "@/components/teachers/invite-staff-button"
import type { ColumnDef } from "@tanstack/react-table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Can } from "@/components/shared/can"

const EMPLOYEE_TYPES = [
  { value: "all", label: "All Types" },
  { value: "teacher", label: "Teacher" },
  { value: "driver", label: "Driver" },
  { value: "clerk", label: "Clerk" },
  { value: "admin", label: "Admin" },
  { value: "accountant", label: "Accountant" },
  { value: "office_boy", label: "Office Boy" },
  { value: "security", label: "Security" },
  { value: "cleaner", label: "Cleaner" },
  { value: "other", label: "Other" },
]

type StaffDialog = "view" | "delete" | null

export default function TeachersPage() {
  const router = useRouter()
  const { data: teacherData, isLoading } = useTeachers()

  const teachers: Teacher[] = teacherData ?? []

  const [activeDialog, setActiveDialog] = useState<StaffDialog>(null)
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null)
  const [employeeTypeFilter, setEmployeeTypeFilter] = useState("all")
  const [selectedTeachers, setSelectedTeachers] = useState<Teacher[]>([])

  const filteredTeachers =
    employeeTypeFilter === "all"
      ? teachers
      : teachers.filter((t) => t.employeeType === employeeTypeFilter)

  const openView = (teacher: Teacher) => {
    setSelectedTeacher(teacher)
    setActiveDialog("view")
  }

  const openEdit = (teacher: Teacher) => {
    // Navigate to full wizard with bound data — never stack with dialogs
    setActiveDialog(null)
    setSelectedTeacher(null)
    router.push(`/teachers/${teacher.id}/edit`)
  }

  const openDelete = (teacher: Teacher) => {
    setSelectedTeacher(teacher)
    setActiveDialog("delete")
  }

  const handleDialogOpenChange = (dialog: StaffDialog, open: boolean) => {
    if (open) {
      setActiveDialog(dialog)
      return
    }
    // Closing current dialog
    if (activeDialog === dialog) {
      setActiveDialog(null)
      // Keep selectedTeacher only if another dialog will open immediately
      setSelectedTeacher(null)
    }
  }

  const handleSelectionChange = useCallback((rows: Teacher[]) => {
    setSelectedTeachers(rows)
  }, [])

  const columns: ColumnDef<Teacher>[] = [
    {
      accessorKey: "fullName",
      header: "Staff Name",
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <GraduationCap className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="font-medium">{row.original.fullName}</p>
            <p className="text-sm text-muted-foreground">{row.original.email}</p>
          </div>
        </div>
      ),
    },
    {
      accessorKey: "employeeCode",
      header: "Employee Code",
      cell: ({ row }) => (
        <span className="font-mono text-sm">{row.original.employeeCode || "—"}</span>
      ),
    },
    {
      accessorKey: "employeeType",
      header: "Type",
      cell: ({ row }) => (
        <span className="text-sm capitalize">
          {row.original.employeeType?.replaceAll("_", " ")}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StaffStatusBadge isRegistered={row.original.isRegistered} />,
    },
    {
      id: "actions",
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => openView(row.original)}>
              <Eye className="mr-2 h-4 w-4" />
              View
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => openEdit(row.original)}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <InviteStaffButton
              teacherId={row.original.id}
              teacherName={row.original.fullName}
              variant="dropdown-item"
            />
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => openDelete(row.original)}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Staff & Curriculum", href: "/staff-curriculum" },
          { label: "Staff" },
        ]}
      />
      <PageHeader title="Staff & Teachers" description="Manage staff, teachers, and other employees">
        <Can permission="teachers:write">
          <div className="flex gap-2">
            <InviteStaffButton selectedTeachers={selectedTeachers} />
            <Button onClick={() => router.push("/teachers/create")}>
              <Plus className="mr-2 h-4 w-4" />
              Add Staff
            </Button>
          </div>
        </Can>
      </PageHeader>

      <div className="flex items-center gap-4">
        <Select value={employeeTypeFilter} onValueChange={setEmployeeTypeFilter}>
          <SelectTrigger className="w-[200px]">
            <Filter className="mr-2 h-4 w-4" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {EMPLOYEE_TYPES.map((type) => (
              <SelectItem key={type.value} value={type.value}>
                {type.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground">
          {filteredTeachers.length} staff member{filteredTeachers.length !== 1 ? "s" : ""}
        </span>
      </div>

      <DynamicDataTable
        data={filteredTeachers}
        columns={columns}
        isLoading={isLoading}
        idField="id"
        searchPlaceholder="Search staff by name or email..."
        selectable={true}
        onSelectionChange={handleSelectionChange}
      />

      <ViewTeacherDialog
        teacher={selectedTeacher}
        open={activeDialog === "view" && !!selectedTeacher}
        onOpenChange={(open) => handleDialogOpenChange("view", open)}
        onEdit={openEdit}
        onDelete={(teacher) => {
          // Switch exclusively to delete — never stack with view
          setSelectedTeacher(teacher)
          setActiveDialog("delete")
        }}
      />

      <DeleteTeacherDialog
        teacher={selectedTeacher}
        open={activeDialog === "delete" && !!selectedTeacher}
        onOpenChange={(open) => handleDialogOpenChange("delete", open)}
        onDeleted={() => {
          setSelectedTeacher(null)
          setActiveDialog(null)
        }}
      />
    </div>
  )
}
