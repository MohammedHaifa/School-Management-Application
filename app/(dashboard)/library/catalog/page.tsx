"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { BookOpen, MoreHorizontal, Pencil, Plus, Tag, Trash2, Upload } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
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
import { LibraryCategoryDialog } from "@/components/library/category-dialog"
import { LibraryImportDialog } from "@/components/library/import-dialog"
import {
  useDeleteLibraryTitle,
  useLibraryCategories,
  useLibraryTitles,
} from "@/hooks/use-library"
import { usePermission } from "@/hooks/use-permission"
import { unwrapList, type LibraryCategory, type LibraryTitle } from "@/lib/api/library"

const apiColumns: ApiColumn[] = [
  { field: "title", headerName: "Title" },
  { field: "author", headerName: "Author" },
  { field: "isbn", headerName: "ISBN" },
  { field: "category", headerName: "Category" },
  { field: "copies", headerName: "Copies" },
]

export default function LibraryCatalogPage() {
  const router = useRouter()
  const canManage = usePermission("library:manage")
  const [q, setQ] = useState("")
  const [search, setSearch] = useState("")
  const { data, isLoading } = useLibraryTitles({ q: search || undefined })
  const { data: categoryData } = useLibraryCategories()
  const deleteTitle = useDeleteLibraryTitle()
  const titles = unwrapList<LibraryTitle>(data)
  const categories = unwrapList<LibraryCategory>(categoryData)
  const [formOpen, setFormOpen] = useState(false)
  const [editItem, setEditItem] = useState<LibraryTitle | null>(null)
  const [deleteItem, setDeleteItem] = useState<LibraryTitle | null>(null)
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)

  const copyCount = useMemo(
    () => titles.reduce((sum, row) => sum + (row._count?.copies ?? 0), 0),
    [titles],
  )

  const renderCell = ({ row, field }: { row: LibraryTitle; field: string; value: unknown }) => {
    if (field === "title") {
      return (
        <button type="button" className="text-left" onClick={() => router.push(`/library/catalog/${row.id}`)}>
          <p className="font-medium hover:underline">{row.title}</p>
          {row.callNumber ? <p className="text-xs text-muted-foreground">{row.callNumber}</p> : null}
        </button>
      )
    }
    if (field === "author") return <span>{row.author || "—"}</span>
    if (field === "isbn") return <span>{row.isbn || "—"}</span>
    if (field === "category") {
      return row.category?.name ? <Badge variant="secondary">{row.category.name}</Badge> : <span className="text-muted-foreground">—</span>
    }
    if (field === "copies") return <span>{row._count?.copies ?? 0}</span>
    return undefined
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <Breadcrumbs items={[{ label: "Library", href: "/library/catalog" }, { label: "Catalog" }]} />
      <PageHeader
        title="Library catalog"
        description={`${titles.length} titles · ${copyCount} copies · ${categories.length} categories`}
      >
        {canManage ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setCategoryOpen(true)}>
              <Tag className="mr-2 h-4 w-4" />
              Category
            </Button>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="mr-2 h-4 w-4" />
              Import
            </Button>
            <Button onClick={() => { setEditItem(null); setFormOpen(true) }}>
              <Plus className="mr-2 h-4 w-4" />
              Add title
            </Button>
          </div>
        ) : null}
      </PageHeader>

      <form
        className="flex max-w-md gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          setSearch(q.trim())
        }}
      >
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search title, author, ISBN, or accession"
        />
        <Button type="submit" variant="secondary">Search</Button>
      </form>

      {!isLoading && titles.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No titles yet"
          description="Add a title or import the paper accession register."
          action={canManage ? { label: "Add title", onClick: () => { setEditItem(null); setFormOpen(true) } } : undefined}
        />
      ) : (
        <DynamicDataTable
          data={titles}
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
                <DropdownMenuItem onClick={() => router.push(`/library/catalog/${row.id}`)}>
                  <BookOpen className="mr-2 h-4 w-4" />
                  Open
                </DropdownMenuItem>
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
          searchPlaceholder="Filter this page…"
          idField="id"
        />
      )}

      <LibraryTitleDialog open={formOpen} onOpenChange={setFormOpen} title={editItem} />
      <LibraryCategoryDialog open={categoryOpen} onOpenChange={setCategoryOpen} category={null} />
      <LibraryImportDialog open={importOpen} onOpenChange={setImportOpen} />

      <Dialog open={Boolean(deleteItem)} onOpenChange={(open) => { if (!open) setDeleteItem(null) }}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Delete title</DialogTitle>
            <DialogDescription>Delete {deleteItem?.title}? This fails if copies still exist.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteItem(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => deleteItem && deleteTitle.mutate(deleteItem.id, { onSuccess: () => setDeleteItem(null) })}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  )
}
