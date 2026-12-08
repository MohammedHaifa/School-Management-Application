"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Eye, MoreHorizontal, Network, Plus } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { DynamicDataTable, type ApiColumn } from "@/components/shared/dynamic-data-table"
import { EmptyState } from "@/components/shared/empty-state"
import { CreateCorporateDialog } from "@/components/corporates/create-corporate-dialog"
import { CorporateStatusBadge } from "@/components/corporates/corporate-status"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useCorporates } from "@/hooks/use-corporates"
import { usePermission } from "@/hooks/use-permission"
import type { Corporate } from "@/lib/api/types"

const columns: ApiColumn[] = [
  { field: "name", headerName: "Corporate" },
  { field: "status", headerName: "Status" },
  { field: "campusCount", headerName: "Schools" },
  { field: "adminCount", headerName: "Admins" },
]

export default function CorporatesPage() {
  const router = useRouter()
  const canWrite = usePermission("tenants:write")
  const { data, isLoading } = useCorporates()
  const [createOpen, setCreateOpen] = useState(false)
  const rows = data ?? []

  const renderCell = ({ row, field }: { row: Corporate; field: string; value: unknown }) => {
    switch (field) {
      case "name":
        return (
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <Network className="h-5 w-5 text-primary" />
            </div>
            <div className="min-w-0">
              <Link href={`/corporates/${row.id}`} className="block truncate font-medium text-foreground hover:underline">
                {row.name}
              </Link>
              <p className="truncate text-sm text-muted-foreground">Group of schools</p>
            </div>
          </div>
        )
      case "status":
        return <CorporateStatusBadge status={row.status} />
      case "campusCount":
        return <span>{row.campusCount}</span>
      case "adminCount":
        return <span>{row.adminCount}</span>
      default:
        return undefined
    }
  }

  const renderActions = (row: Corporate) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <MoreHorizontal className="h-4 w-4" />
          <span className="sr-only">Open menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => router.push(`/corporates/${row.id}`)}>
          <Eye className="mr-2 h-4 w-4" />
          View details
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <PageHeader
        title="Corporates"
        description="Group existing schools under one corporate. Each school stays its own tenant."
      >
        {canWrite ? (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add corporate
          </Button>
        ) : null}
      </PageHeader>

      {!isLoading && rows.length === 0 ? (
        <EmptyState
          icon={Network}
          title="No corporates yet"
          description="Create a corporate, then link schools that already exist and invite the people who can enter them."
          action={canWrite ? { label: "Add corporate", onClick: () => setCreateOpen(true) } : undefined}
        />
      ) : (
        <DynamicDataTable
          data={rows}
          apiColumns={columns}
          renderCell={renderCell}
          renderActions={renderActions}
          isLoading={isLoading}
          selectable={false}
          searchPlaceholder="Search corporates..."
          idField="id"
        />
      )}

      <CreateCorporateDialog open={createOpen} onOpenChange={setCreateOpen} />
    </motion.div>
  )
}
