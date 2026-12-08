"use client"

import { use, useState } from "react"
import { motion } from "framer-motion"
import { Hash, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react"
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
import { LibraryTitleDialog } from "@/components/library/title-dialog"
import { LibraryCopyDialog } from "@/components/library/copy-dialog"
import { useDeleteLibraryCopy, useLibraryTitle } from "@/hooks/use-library"
import { usePermission } from "@/hooks/use-permission"
import type { LibraryCopy, LibraryTitle } from "@/lib/api/library"

const apiColumns: ApiColumn[] = [
  { field: "accessionNumber", headerName: "Accession" },
  { field: "status", headerName: "Status" },
  { field: "holder", headerName: "Holder" },
  { field: "source", headerName: "Source" },
  { field: "acquiredOn", headerName: "Acquired" },
]

export default function LibraryTitleDetailPage({ params }: { params: Promise<{ titleId: string }> }) {
  const { titleId } = use(params)
  const canManage = usePermission("library:manage")
  const { data, isLoading } = useLibraryTitle(titleId)
  const deleteCopy = useDeleteLibraryCopy()
  const title = ((data as { data?: LibraryTitle })?.data || data) as LibraryTitle | undefined
  const copies = title?.copies || []
  const [editTitleOpen, setEditTitleOpen] = useState(false)
  const [copyOpen, setCopyOpen] = useState(false)
  const [editCopy, setEditCopy] = useState<LibraryCopy | null>(null)
  const [deleteItem, setDeleteItem] = useState<LibraryCopy | null>(null)

  const renderCell = ({ row, field }: { row: LibraryCopy; field: string; value: unknown }) => {
    if (field === "accessionNumber") return <span className="font-medium">{row.accessionNumber}</span>
    if (field === "status") {
      return <Badge variant={row.status === "available" ? "secondary" : row.status === "issued" ? "default" : "outline"}>{row.status}</Badge>
    }
    if (field === "holder") {
      if (row.openIssue) return <span>{row.openIssue.borrowerName} · due {row.openIssue.dueAt}</span>
      return <span className="text-muted-foreground">—</span>
    }
    if (field === "source") return <span>{row.source || "—"}</span>
    if (field === "acquiredOn") return <span>{row.acquiredOn || "—"}</span>
    return undefined
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <Breadcrumbs items={[
        { label: "Library", href: "/library/catalog" },
        { label: "Catalog", href: "/library/catalog" },
        { label: title?.title || "Title" },
      ]} />
      <PageHeader
        title={title?.title || "Title"}
        description={[title?.author, title?.isbn, title?.category?.name].filter(Boolean).join(" · ") || "Copies of this title"}
      >
        {canManage ? (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setEditTitleOpen(true)}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit title
            </Button>
            <Button onClick={() => { setEditCopy(null); setCopyOpen(true) }}>
              <Plus className="mr-2 h-4 w-4" />
              Add accession
            </Button>
          </div>
        ) : null}
      </PageHeader>

      {!isLoading && copies.length === 0 ? (
        <EmptyState
          icon={Hash}
          title="No copies"
          description="Add the first accession from the paper register."
          action={canManage ? { label: "Add accession", onClick: () => { setEditCopy(null); setCopyOpen(true) } } : undefined}
        />
      ) : (
        <DynamicDataTable
          data={copies}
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
                <DropdownMenuItem onClick={() => { setEditCopy(row); setCopyOpen(true) }}>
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
          searchPlaceholder="Search accessions…"
          idField="id"
        />
      )}

      {title ? <LibraryTitleDialog open={editTitleOpen} onOpenChange={setEditTitleOpen} title={title} /> : null}
      <LibraryCopyDialog open={copyOpen} onOpenChange={setCopyOpen} titleId={titleId} copy={editCopy} />

      <Dialog open={Boolean(deleteItem)} onOpenChange={(open) => { if (!open) setDeleteItem(null) }}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Delete copy</DialogTitle>
            <DialogDescription>
              Delete accession {deleteItem?.accessionNumber}? This fails if the copy has issue history — withdraw it instead.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteItem(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => deleteItem && deleteCopy.mutate(deleteItem.id, { onSuccess: () => setDeleteItem(null) })}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  )
}
