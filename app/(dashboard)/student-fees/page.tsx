"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { UserCheck, Eye, Pencil, Trash2, Plus, MoreVertical, IndianRupee } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/components/shared/page-header"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useStudentFees, useDeleteStudentFee } from "@/hooks/use-fees"
import { ViewStudentFeeDialog } from "@/components/fees/view-student-fee-dialog"
import { DeleteStudentFeeDialog } from "@/components/fees/delete-student-fee-dialog"
import { format } from "date-fns"
import { toast } from "@/components/ui/sonner"
import { Can } from "@/components/shared/can"
import type { StudentFee } from "@/lib/api/fees"
import { formatStudentFeeDiscount } from "@/lib/fees/discount"
import { customizeStudentFeeHref } from "@/lib/fees/student-fee-routes"

export default function StudentFeesPage() {
  const router = useRouter()
  const [filterValues, setFilterValues] = useState<{
    courseId?: string
    gradeId?: string
    sectionId?: string
  }>({})

  const selectedSectionId = filterValues.sectionId || ""
  const filters: Record<string, string> = {}
  if (filterValues.courseId) filters.courseId = filterValues.courseId
  if (filterValues.gradeId) filters.gradeId = filterValues.gradeId
  if (selectedSectionId) {
    filters.sectionId = selectedSectionId
    filters.includeRoster = "1"
  }

  const { data, isLoading } = useStudentFees(
    selectedSectionId || filterValues.gradeId ? filters : undefined,
  )
  const deleteStudentFee = useDeleteStudentFee()

  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedStudentFee, setSelectedStudentFee] = useState<StudentFee | null>(null)

  const studentFees: StudentFee[] = data || []
  const hasActiveFilters = Boolean(
    filterValues.courseId || filterValues.gradeId || filterValues.sectionId,
  )

  const handleView = (studentFee: StudentFee) => {
    setSelectedStudentFee(studentFee)
    setViewDialogOpen(true)
  }

  const handleEdit = (studentFee: StudentFee) => {
    if (studentFee.isSectionDefault) {
      router.push(customizeStudentFeeHref(studentFee))
      return
    }
    router.push(`/student-fees/${studentFee.id}/edit`)
  }

  const handleDelete = (studentFee: StudentFee) => {
    setSelectedStudentFee(studentFee)
    setDeleteDialogOpen(true)
  }

  const handleBulkDelete = async (selectedRows: StudentFee[]) => {
    const assigned = selectedRows.filter((row) => !row.isSectionDefault)
    if (!assigned.length) {
      toast.error("Section default rows cannot be deleted. Customize a student first.")
      return
    }
    if (!window.confirm(`Delete ${assigned.length} student fee record(s)? Records with payments cannot be deleted.`)) return
    try {
      await Promise.all(assigned.map((row) => deleteStudentFee.mutateAsync(row.id)))
      toast.success(`Successfully deleted ${assigned.length} student fee(s)`)
    } catch {
      toast.error("Failed to delete some student fees")
    }
  }

  const defaultColumns = [
    { field: "student", headerName: "Student" },
    { field: "rollNumber", headerName: "Roll" },
    { field: "section", headerName: "Section" },
    { field: "academicYear", headerName: "Academic Year" },
    { field: "totalActualFee", headerName: "Actual Fee" },
    { field: "totalNegotiatedFee", headerName: "Negotiated Fee" },
    { field: "totalPaid", headerName: "Paid Amount" },
    { field: "totalRefunded", headerName: "Refunded" },
    { field: "balance", headerName: "Balance" },

    { field: "nextDueDate", headerName: "Next Due Date" },
    { field: "discountType", headerName: "Discount" },
  ]

  return (
    <>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader title="Student Fees" description="Assign and customize student fee records. Collect a payment from the row menu when a parent pays.">
          <Can permission="student-fees:write">
            <Button asChild>
              <Link href="/student-fees/create">
                <Plus className="mr-2 h-4 w-4" />
                Add Student Fee
              </Link>
            </Button>
          </Can>
        </PageHeader>

        <Card className="border-border/60">
          <CardContent className="space-y-3 pt-6">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold">Filter student fees</h3>
              <p className="text-sm text-muted-foreground">
                Select a section to see every student roll. Students without a custom record show the section default fee.
              </p>
            </div>
            <HierarchicalFilter
              filters={["courses", "grades", "sections"]}
              values={filterValues}
              onChange={setFilterValues}
              labels={{
                courseId: "Course",
                gradeId: "Grade",
                sectionId: "Section",
              }}
              compact
            />
            {hasActiveFilters && (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setFilterValues({})}>
                  Reset filters
                </Button>
                {!selectedSectionId && (
                  <p className="text-sm text-muted-foreground">
                    Choose a section to load student fee records
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <DynamicDataTable
          data={studentFees}
          apiColumns={defaultColumns}
          isLoading={isLoading}
          onBulkDelete={handleBulkDelete}
          idField="id"
          renderCell={({ row, field }: { row: StudentFee; field: string; value: unknown }) => {
            if (field === "student") {
              return (
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10">
                    <UserCheck className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium">
                      {row.enrollment?.student?.firstName} {row.enrollment?.student?.lastName}
                    </p>
                    {row.isSectionDefault && (
                      <Badge variant="outline" className="mt-0.5 text-[10px] font-normal">
                        Section default
                      </Badge>
                    )}
                  </div>
                </div>
              )
            }

            if (field === "rollNumber") {
              return <span className="text-sm font-medium">{row.enrollment?.rollNumber || "—"}</span>
            }

            if (field === "section") {
              return <span className="text-sm">{row.enrollment?.section?.sectionName || "—"}</span>
            }

            if (field === "academicYear") {
              return <span className="text-sm">{row.enrollment?.academicYear?.name || "—"}</span>
            }

            if (field === "totalActualFee") {
              return <span className="text-sm font-medium">₹{row.totalActualFee.toLocaleString()}</span>
            }

            if (field === "totalNegotiatedFee") {
              return <span className="text-sm font-medium">₹{row.totalNegotiatedFee.toLocaleString()}</span>
            }

            if (field === "totalPaid") {
              return (
                <span className="text-sm font-medium text-green-600">
                  ₹{row.totalPaid.toLocaleString()}
                </span>
              )
            }

            if (field === "totalRefunded") {
              return (
                <span className="text-sm font-medium text-red-500">
                  ₹{row.totalRefunded.toLocaleString()}
                </span>
              )
            }

            if (field === "balance") {

              const isOverdue = Boolean(row.overdue)
              return (
                <span className={`text-sm font-medium ${row.balance === 0 ? "text-green-600" : isOverdue ? "text-red-600" : "text-amber-600"}`}>
                  {row.balance === 0 ? "₹0" : `₹${row.balance.toLocaleString()}`}
                </span>
              )
            }

            if (field === "nextDueDate") {
              if (!row.nextDueDate) return <span className="text-sm text-muted-foreground">—</span>
              const dueDate = new Date(row.nextDueDate)
              const isOverdue = dueDate < new Date()
              return (
                <span className={`text-sm ${isOverdue ? "text-red-600 font-medium" : ""}`}>
                  {format(dueDate, "MMM d, yyyy")}
                </span>
              )
            }

            if (field === "discountType") {
              return (
                <span className="text-sm font-medium">{formatStudentFeeDiscount(row)}</span>
              )
            }

            if (field === "createdAt" || field === "updatedAt") {
              return (
                <span className="text-sm text-muted-foreground">
                  {format(new Date(row[field as keyof StudentFee] as string), "MMM d, yyyy")}
                </span>
              )
            }

            return undefined
          }}
          renderActions={(row: StudentFee) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleView(row)}>
                  <Eye className="mr-2 h-4 w-4" />
                  View Details
                </DropdownMenuItem>
                {!row.isSectionDefault && (
                  <Can permission="fee-payments:collect">
                    <DropdownMenuItem
                      onClick={() => router.push(`/fee-payments/new?studentFeeId=${row.id}`)}
                    >
                      <IndianRupee className="mr-2 h-4 w-4" />
                      Collect Fee
                    </DropdownMenuItem>
                  </Can>
                )}
                <Can permission="student-fees:write">
                  <DropdownMenuItem onClick={() => handleEdit(row)}>
                    <Pencil className="mr-2 h-4 w-4" />
                    {row.isSectionDefault ? "Customize fee" : "Edit"}
                  </DropdownMenuItem>
                </Can>
                {!row.isSectionDefault && (
                  <Can permission="student-fees:write">
                    <DropdownMenuItem onClick={() => handleDelete(row)} className="text-destructive focus:text-destructive">
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </DropdownMenuItem>
                  </Can>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />
      </motion.div>

      <ViewStudentFeeDialog
        open={viewDialogOpen}
        onOpenChange={setViewDialogOpen}
        studentFee={selectedStudentFee}
        onCollect={() => {
          if (!selectedStudentFee?.id) return
          setViewDialogOpen(false)
          router.push(`/fee-payments/new?studentFeeId=${selectedStudentFee.id}`)
        }}
      />
      <DeleteStudentFeeDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen} studentFee={selectedStudentFee} />
    </>
  )
}
