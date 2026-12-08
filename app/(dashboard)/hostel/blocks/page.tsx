"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Building2, Plus, MoreHorizontal, Pencil, Trash2, Layers, DoorOpen } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useHostelBlocks } from "@/hooks/use-hostel"
import { CreateBlockDialog } from "@/components/hostel/create-block-dialog"
import { EditBlockDialog } from "@/components/hostel/edit-block-dialog"
import { DeleteBlockDialog } from "@/components/hostel/delete-block-dialog"
import { usePermission } from "@/hooks/use-permission"
import { unwrapList, type HostelBlock } from "@/lib/api/hostel"
import Link from "next/link"

const GENDER_LABELS: Record<string, string> = {
  Male: "Boys",
  Female: "Girls",
  Other: "Common",
}

function roomCountForBlock(block: HostelBlock) {
  if (!block.floors?.length) return 0
  return block.floors.reduce((sum, floor) => sum + (floor._count?.rooms ?? floor.rooms?.length ?? 0), 0)
}

export default function HostelBlocksPage() {
  const { data, isLoading } = useHostelBlocks()
  const canManage = usePermission("hostel:manage")
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [selected, setSelected] = useState<HostelBlock | null>(null)
  const blocks = unwrapList<HostelBlock>(data)

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <Breadcrumbs items={[{ label: "Hostel", href: "/hostel/blocks" }, { label: "Blocks" }]} />
      <PageHeader
        title="Hostel Blocks"
        description="Create room types first, then add hostel blocks. After a block exists, add floors and rooms, then allocate students."
      >
        {canManage ? (
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Block
          </Button>
        ) : null}
      </PageHeader>

      <div className="flex flex-wrap gap-2 text-sm">
        <Button variant="outline" size="sm" asChild>
          <Link href="/hostel/room-types">Room types</Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href="/hostel/allocations">Student allocations</Link>
        </Button>
      </div>

      {!isLoading && blocks.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No hostel blocks yet"
          description="Create room types first, then add a hostel block. After that, add floors and rooms inside the block."
          action={canManage ? { label: "Add Block", onClick: () => setIsCreateOpen(true) } : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {blocks.map((block) => {
            const rooms = roomCountForBlock(block)
            return (
              <motion.div
                key={block.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.2 }}
              >
                <Link href={`/hostel/blocks/${block.id}`}>
                  <Card className="group h-full cursor-pointer transition-all duration-200 hover:shadow-lg">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 transition-colors group-hover:bg-primary/15">
                            <Building2 className="h-6 w-6 text-primary" />
                          </div>
                          <div>
                            <CardTitle className="text-lg">{block.name}</CardTitle>
                            {block.code ? <p className="text-sm text-muted-foreground">{block.code}</p> : null}
                          </div>
                        </div>
                        {canManage ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild onClick={(event) => event.preventDefault()}>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                                <span className="sr-only">Open menu</span>
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" onClick={(event) => event.preventDefault()}>
                              <DropdownMenuItem onClick={() => { setSelected(block); setIsEditOpen(true) }}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => { setSelected(block); setIsDeleteOpen(true) }}
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : null}
                      </div>
                    </CardHeader>
                    <CardContent>
                      {block.description ? (
                        <p className="mb-4 line-clamp-2 text-sm text-muted-foreground">{block.description}</p>
                      ) : null}
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        {block.gender ? (
                          <Badge variant="secondary" className="text-xs">{GENDER_LABELS[block.gender] || block.gender}</Badge>
                        ) : null}
                        <Badge variant={block.status === "active" ? "outline" : "secondary"} className="text-xs capitalize">
                          {block.status}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                          <Layers className="h-4 w-4" />
                          <span>{block._count?.floors || 0} floors</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <DoorOpen className="h-4 w-4" />
                          <span>{rooms} room{rooms !== 1 ? "s" : ""}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              </motion.div>
            )
          })}
        </div>
      )}

      <CreateBlockDialog open={isCreateOpen} onOpenChange={setIsCreateOpen} />
      {selected ? <EditBlockDialog open={isEditOpen} onOpenChange={setIsEditOpen} block={selected} /> : null}
      {selected ? <DeleteBlockDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen} block={selected} /> : null}
    </motion.div>
  )
}
