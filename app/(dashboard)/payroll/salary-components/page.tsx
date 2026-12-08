"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { ListOrdered, Pencil, Trash2, Plus, MoreVertical } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { toast } from "@/components/ui/sonner"
import { format } from "date-fns"
import { listSalaryComponents, deleteSalaryComponent } from "@/lib/api/payroll"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"

interface SalaryComponent {
  id: string
  name: string
  description: string | null
  type: string
  isActive: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export default function SalaryComponentsPage() {
  const router = useRouter()
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ["salary-components"],
    queryFn: listSalaryComponents,
    refetchOnMount: "always",
  })

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedComponent, setSelectedComponent] = useState<SalaryComponent | null>(null)

  const components: SalaryComponent[] = Array.isArray(data)
    ? data
    : Array.isArray((data as { data?: SalaryComponent[] } | undefined)?.data)
      ? ((data as { data: SalaryComponent[] }).data)
      : []

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteSalaryComponent(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["salary-components"] })
      toast.success("Salary component deleted successfully")
      setDeleteDialogOpen(false)
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const defaultColumns = [
    { field: "name", headerName: "Name" },
    { field: "description", headerName: "Description" },
    { field: "type", headerName: "Type" },
    { field: "isActive", headerName: "Status" },
    { field: "sortOrder", headerName: "Sort Order" },
    { field: "createdAt", headerName: "Created" },
  ]

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <PageHeader
        title="Salary Components"
        description="Manage salary components like HRA, Allowances, Basic Salary, etc."
      >
        <Button onClick={() => router.push("/payroll/salary-components/create")}>
          <Plus className="mr-2 h-4 w-4" />
          Add Component
        </Button>
      </PageHeader>

      <DynamicDataTable
        data={components}
        apiColumns={defaultColumns}
        isLoading={isLoading}
        idField="id"
        renderCell={({ row, field }: { row: SalaryComponent; field: string; value: unknown }) => {
          if (field === "name") {
            return (
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10">
                  <ListOrdered className="h-4 w-4 text-primary" />
                </div>
                <span className="font-medium">{row.name}</span>
              </div>
            )
          }

          if (field === "description") {
            return <span className="text-sm text-muted-foreground">{row.description || "—"}</span>
          }

          if (field === "type") {
            return (
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  row.type === "EARNING"
                    ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                    : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                }`}
              >
                {row.type}
              </span>
            )
          }

          if (field === "isActive") {
            return (
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  row.isActive
                    ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                    : "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400"
                }`}
              >
                {row.isActive ? "Active" : "Inactive"}
              </span>
            )
          }

          if (field === "sortOrder") {
            return <span className="text-sm text-muted-foreground">{row.sortOrder}</span>
          }

          if (field === "createdAt") {
            return (
              <span className="text-sm text-muted-foreground">
                {format(new Date(row.createdAt), "MMM d, yyyy")}
              </span>
            )
          }

          return undefined
        }}
        renderActions={(row: SalaryComponent) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => router.push(`/payroll/salary-components/${row.id}/edit`)}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => {
                  setSelectedComponent(row)
                  setDeleteDialogOpen(true)
                }}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />

      {/* Delete Confirmation */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Delete Salary Component</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{selectedComponent?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => selectedComponent && deleteMutation.mutate(selectedComponent.id)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  )
}
