"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { format } from "date-fns"
import { Download, LibraryBig, MoreVertical, Plus, Trash2 } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/shared/empty-state"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { CreatePlatformSyllabusDialog } from "@/components/curriculum/create-platform-syllabus-dialog"
import {
  useDeletePlatformSyllabus,
  usePlatformSyllabi,
} from "@/hooks/use-platform-syllabus"
import { platformSyllabusApi } from "@/lib/api/platform-syllabus"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"

export default function CurriculumListPage() {
  const router = useRouter()
  const { data: rows = [], isLoading } = usePlatformSyllabi()
  const remove = useDeletePlatformSyllabus()
  const [createOpen, setCreateOpen] = useState(false)

  return (
    <>
      <Breadcrumbs items={[{ label: "Curriculum" }]} />
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Curriculum"
          description="Board syllabus indexes (unit and topic titles). Upload is grade-wise. Schools import these later."
        >
          <Button
            variant="outline"
            onClick={async () => {
              try {
                await platformSyllabusApi.downloadTemplate()
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Download failed")
              }
            }}
          >
            <Download className="mr-2 h-4 w-4" />
            Download grade template
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add syllabus
          </Button>
        </PageHeader>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={LibraryBig}
            title="No board syllabi yet"
            description="Add CBSE, ICSE, or APSSC, then upload each grade’s subject / unit / topic index."
            action={{ label: "Add syllabus", onClick: () => setCreateOpen(true) }}
          />
        ) : (
          <div className="rounded-xl border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Grades</TableHead>
                  <TableHead>Subjects</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className="cursor-pointer"
                    onClick={() => router.push(`/curriculum/${row.id}`)}
                  >
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell className="text-muted-foreground">{row.gradeCount}</TableCell>
                    <TableCell className="text-muted-foreground">{row.subjectCount}</TableCell>
                    <TableCell>
                      {row.status === "published" ? (
                        <Badge>Published</Badge>
                      ) : (
                        <Badge variant="secondary">Draft</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.updatedAt ? format(new Date(row.updatedAt), "MMM d, yyyy") : "—"}
                    </TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => router.push(`/curriculum/${row.id}`)}>
                            Open
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => {
                              if (confirm(`Delete ${row.name}? This removes all grades and topics.`)) {
                                remove.mutate(row.id)
                              }
                            }}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </motion.div>

      <CreatePlatformSyllabusDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  )
}
