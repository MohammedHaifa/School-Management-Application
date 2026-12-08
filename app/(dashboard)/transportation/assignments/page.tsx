"use client"

import { useMemo, useState } from "react"
import { motion } from "framer-motion"
import { Bus, Eye, Pencil, Trash2, Plus, MoreVertical, Zap } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  useTransportAssignments,
  useDeleteTransportAssignment,
  useAutoAssignVehicles,
} from "@/hooks/use-transportation"
import { ViewTransportAssignmentDialog } from "@/components/transportation/transport-assignments/view-transport-assignment-dialog"
import { DeleteTransportAssignmentDialog } from "@/components/transportation/transport-assignments/delete-transport-assignment-dialog"
import { format } from "date-fns"
import { toast } from "@/components/ui/sonner"
import type { TransportAssignment } from "@/lib/api/transportation"
import Link from "next/link"
import { usePermission } from "@/hooks/use-permission"

export default function TransportAssignmentsPage() {
  const [courseId, setCourseId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")

  const listFilters = useMemo(() => {
    const params: Record<string, string> = {}
    if (sectionId) params.sectionId = sectionId
    else if (gradeId) params.gradeId = gradeId
    else if (courseId) params.courseId = courseId
    return Object.keys(params).length ? params : undefined
  }, [sectionId, gradeId, courseId])

  const { data: assignmentsData, isLoading } = useTransportAssignments(listFilters)
  const deleteAssignment = useDeleteTransportAssignment()
  const autoAssign = useAutoAssignVehicles()
  const canAssign = usePermission("transport:assign")

  const [viewOpen, setViewOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [selected, setSelected] = useState<TransportAssignment | null>(null)

  const assignments: TransportAssignment[] = assignmentsData || []

  const handleView = (a: TransportAssignment) => {
    setSelected(a)
    setViewOpen(true)
  }

  const handleDelete = (a: TransportAssignment) => {
    setSelected(a)
    setDeleteOpen(true)
  }

  const handleBulkDelete = async (selectedRows: TransportAssignment[]) => {
    const toDelete = selectedRows.filter((row) => row.assignmentId)
    if (!toDelete.length) {
      toast.error("Select assigned students to remove a pickup/vehicle assignment")
      return
    }
    try {
      await Promise.all(toDelete.map((row) => deleteAssignment.mutateAsync(row.assignmentId!)))
      toast.success(`Successfully deleted ${toDelete.length} assignment(s)`)
    } catch {
      toast.error("Failed to delete some assignments")
    }
  }

  const handleAutoAssign = async () => {
    try {
      await autoAssign.mutateAsync()
    } catch {
      // Error handled by mutation
    }
  }

  const assignmentColumns = [
    { field: "student", headerName: "Student" },
    { field: "rollNumber", headerName: "Roll" },
    { field: "pickupPoint", headerName: "Pickup Point" },
    { field: "vehicle", headerName: "Vehicle" },
    { field: "category", headerName: "Category" },
    { field: "assignmentStatus", headerName: "Assignment Status" },
    { field: "isActive", headerName: "Status" },
  ]

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Transportation", href: "/transportation" },
          { label: "Assignments" },
        ]}
      />
      <PageHeader
        title="Transport Assignments"
        description="Students who opted into school transport. Assign pickup and vehicle here."
      >
        {canAssign ? (
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleAutoAssign} disabled={autoAssign.isPending}>
              <Zap className="mr-2 h-4 w-4" />
              {autoAssign.isPending ? "Auto-Assigning..." : "Auto-Assign"}
            </Button>
            <Link href="/transportation/assignments/create">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Assignment
              </Button>
            </Link>
          </div>
        ) : null}
      </PageHeader>

      <Card>
        <CardContent className="px-4 py-4">
          <HierarchicalFilter
            filters={["courses", "grades", "sections"]}
            values={{ courseId, gradeId, sectionId }}
            onChange={(v) => {
              setCourseId(v.courseId || "")
              setGradeId(v.gradeId || "")
              setSectionId(v.sectionId || "")
            }}
            labels={{
              courseId: "Course",
              gradeId: "Grade",
              sectionId: "Section",
            }}
            compact
          />
        </CardContent>
      </Card>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <DynamicDataTable
          data={assignments}
          apiColumns={assignmentColumns}
          isLoading={isLoading}
          onBulkDelete={handleBulkDelete}
          idField="enrollmentId"
          renderCell={({ row, field, value }: { row: TransportAssignment; field: string; value: unknown }) => {
            if (field === "student") {
              return (
                <span>
                  {row.enrollment?.student
                    ? `${row.enrollment.student.firstName} ${row.enrollment.student.lastName}`
                    : "—"}
                </span>
              )
            }
            if (field === "rollNumber") {
              return <span className="tabular-nums">{row.rollNumber || row.enrollment?.rollNumber || "—"}</span>
            }
            if (field === "pickupPoint") {
              return <span>{row.pickupPoint?.name || "—"}</span>
            }
            if (field === "vehicle") {
              return <span>{row.vehicle?.name || "—"}</span>
            }
            if (field === "assignmentStatus") {
              const assigned = row.assignmentStatus === "assigned"
              return (
                <span className={`text-sm font-medium ${assigned ? "text-emerald-600" : "text-amber-600"}`}>
                  {assigned ? "Assigned" : "Unassigned"}
                </span>
              )
            }
            if (field === "category") {
              return <span>{row.category?.name || "—"}</span>
            }
            if (field === "isActive") {
              return (
                <span className={`text-sm font-medium ${row.isActive ? "text-green-600" : "text-muted-foreground"}`}>
                  {row.isActive ? "Active" : "Inactive"}
                </span>
              )
            }
            if (field === "createdAt" || field === "updatedAt") {
              return (
                <span className="text-sm text-muted-foreground">
                  {format(new Date(row[field as keyof TransportAssignment] as string), "MMM d, yyyy")}
                </span>
              )
            }
            return undefined
          }}
          renderActions={(row: TransportAssignment) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {row.assignmentId ? (
                  <>
                    <DropdownMenuItem onClick={() => handleView(row)}>
                      <Eye className="mr-2 h-4 w-4" />
                      View
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href={`/transportation/assignments/${row.assignmentId}/edit`}>
                        <Pencil className="mr-2 h-4 w-4" />
                        Edit
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleDelete(row)} className="text-destructive">
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </DropdownMenuItem>
                  </>
                ) : (
                  <DropdownMenuItem asChild>
                    <Link
                      href={`/transportation/assignments/create?enrollmentId=${row.enrollmentId}&sectionId=${row.enrollment?.section?.id || ""}&gradeId=${row.enrollment?.grade?.id || ""}&courseId=${row.enrollment?.grade?.courseId || ""}`}
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Assign
                    </Link>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />
      </motion.div>

      <ViewTransportAssignmentDialog open={viewOpen} onOpenChange={setViewOpen} assignment={selected} />
      <DeleteTransportAssignmentDialog open={deleteOpen} onOpenChange={setDeleteOpen} assignment={selected} />
    </div>
  )
}
