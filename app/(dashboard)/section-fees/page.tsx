"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { DollarSign, Eye, Pencil, Trash2, Plus, UserPlus } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useSectionFees, useDeleteSectionFee, useAssignSectionFee } from "@/hooks/use-fees"
import { Can } from "@/components/shared/can"
import { CreateSectionFeeDialog } from "@/components/fees/create-section-fee-dialog"
import { ViewSectionFeeDialog } from "@/components/fees/view-section-fee-dialog"
import { EditSectionFeeDialog } from "@/components/fees/edit-section-fee-dialog"
import { DeleteSectionFeeDialog } from "@/components/fees/delete-section-fee-dialog"
import { format } from "date-fns"
import { MoreVertical } from "lucide-react"
import { toast } from "@/components/ui/sonner"
import type { SectionFee } from "@/lib/api/fees"

export default function SectionFeesPage() {
  const { data, isLoading } = useSectionFees()
  const deleteSectionFee = useDeleteSectionFee()
  const assignSectionFee = useAssignSectionFee()

  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedSectionFee, setSelectedSectionFee] = useState<SectionFee | null>(null)

  const sectionFees: SectionFee[] = data || []

  const handleView = (sectionFee: SectionFee) => {
    setSelectedSectionFee(sectionFee)
    setViewDialogOpen(true)
  }

  const handleEdit = (sectionFee: SectionFee) => {
    setSelectedSectionFee(sectionFee)
    setEditDialogOpen(true)
  }

  const handleDelete = (sectionFee: SectionFee) => {
    setSelectedSectionFee(sectionFee)
    setDeleteDialogOpen(true)
  }

  const handleBulkDelete = async (selectedRows: SectionFee[]) => {
    if (!window.confirm(`Delete ${selectedRows.length} section fee structure(s)? Structures with payments cannot be deleted.`)) return
    try {
      await Promise.all(selectedRows.map((row) => deleteSectionFee.mutateAsync(row.id)))
      toast.success(`Successfully deleted ${selectedRows.length} section fee(s)`)
    } catch {
      toast.error("Failed to delete some section fees")
    }
  }

  const handleAssign = async (sectionFee: SectionFee) => {
    const gradeName = sectionFee.section?.grade?.gradeName
    const sectionName = sectionFee.section?.sectionName
    const target = [gradeName, sectionName].filter(Boolean).join(" · ") || "this section"
    if (!window.confirm(`Assign this fee structure to all active students in ${target}? Existing student fees will be skipped.`)) {
      return
    }
    await assignSectionFee.mutateAsync(sectionFee.id)
  }

  const defaultColumns = [
    { field: "section.grade.gradeName", headerName: "Grade" },
    { field: "section", headerName: "Section" },
    { field: "academicYear", headerName: "Academic Year" },
    { field: "termCount", headerName: "Terms" },
    { field: "headsTotal", headerName: "Annual total" },
    { field: "termFee", headerName: "Term fee" },
    { field: "createdAt", headerName: "Created At" },
  ]

  return (
    <>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader title="Section Fees" description="Section-wide fee heads, payment terms, and due dates">
          <Can permission="section-fees:write">
            <Button onClick={() => setCreateDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Section Fee
            </Button>
          </Can>
        </PageHeader>

        <DynamicDataTable
          data={sectionFees}
          apiColumns={defaultColumns}
          isLoading={isLoading}
          onBulkDelete={handleBulkDelete}
          idField="id"
          searchPlaceholder="Search grades, sections, years, amounts..."
          renderCell={({ row, field }: { row: SectionFee; field: string; value: unknown }) => {
            if (field === "section.grade.gradeName") {
              return <span className="text-sm font-medium">{row.section?.grade?.gradeName || "—"}</span>
            }

            if (field === "section") {
              return (
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10">
                    <DollarSign className="h-4 w-4 text-primary" />
                  </div>
                  <span className="font-medium">{row.section?.sectionName || "—"}</span>
                </div>
              )
            }

            if (field === "academicYear") {
              return <span className="text-sm">{row.academicYear?.name || "—"}</span>
            }

            if (field === "termCount") {
              const terms = row.terms || []
              if (!terms.length) {
                return <span className="text-sm font-medium">{row.termCount}</span>
              }
              return (
                <div className="text-sm">
                  <p className="font-medium">{terms.length} term{terms.length === 1 ? "" : "s"}</p>
                  <p className="text-xs text-muted-foreground">
                    {terms
                      .slice(0, 2)
                      .map((term) => `${term.name} ${format(new Date(term.dueDate), "d MMM")}`)
                      .join(" · ")}
                    {terms.length > 2 ? "…" : ""}
                  </p>
                </div>
              )
            }

            if (field === "headsTotal") {
              const total = row.headsTotal ?? (row.heads || []).reduce((sum, head) => sum + (head.amount || 0), 0)
              return <span className="text-sm font-medium">{total ? `₹${total.toLocaleString("en-IN")}` : "—"}</span>
            }

            if (field === "termFee") {
              const amount = row.termFee
              const terms = row.terms || []
              if (!amount) return <span className="text-sm text-muted-foreground">—</span>
              return (
                <div className="text-sm">
                  <p className="font-medium">₹{amount.toLocaleString("en-IN")}</p>
                  {terms.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {terms.map((term) => term.name).join(" · ")}
                    </p>
                  )}
                </div>
              )
            }

            if (field === "createdAt" || field === "updatedAt") {
              return (
                <span className="text-sm text-muted-foreground">
                  {format(new Date(row[field as keyof SectionFee] as string), "MMM d, yyyy")}
                </span>
              )
            }

            return undefined
          }}
          renderActions={(row: SectionFee) => (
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
                <Can permission="student-fees:write">
                  <DropdownMenuItem onClick={() => handleAssign(row)} disabled={assignSectionFee.isPending}>
                    <UserPlus className="mr-2 h-4 w-4" />
                    Assign to students
                  </DropdownMenuItem>
                </Can>
                <Can permission="section-fees:write">
                  <DropdownMenuItem onClick={() => handleEdit(row)}>
                    <Pencil className="mr-2 h-4 w-4" />
                    Edit
                  </DropdownMenuItem>
                </Can>
                <Can permission="section-fees:delete">
                  <DropdownMenuItem onClick={() => handleDelete(row)} className="text-destructive focus:text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                </Can>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />
      </motion.div>

      <CreateSectionFeeDialog open={createDialogOpen} onOpenChange={setCreateDialogOpen} />
      <ViewSectionFeeDialog open={viewDialogOpen} onOpenChange={setViewDialogOpen} sectionFee={selectedSectionFee} />
      <EditSectionFeeDialog open={editDialogOpen} onOpenChange={setEditDialogOpen} sectionFee={selectedSectionFee} />
      <DeleteSectionFeeDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen} sectionFee={selectedSectionFee} />
    </>
  )
}
