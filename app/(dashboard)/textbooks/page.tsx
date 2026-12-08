"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { BookOpen, Plus, Loader2, Trash2 } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/shared/empty-state"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { CreateBookDialog } from "@/components/textbooks/create-book-dialog"
import { DeleteTextbookDialog } from "@/components/textbooks/delete-textbook-dialog"
import { IngestStatus } from "@/components/textbooks/ingest-status"
import { useLearnBooks } from "@/hooks/use-learn-catalog"
import { latestIngestJob, type LearnBook } from "@/lib/api/learn"

export default function TextbooksPage() {
  const router = useRouter()
  const { data: books = [], isLoading } = useLearnBooks()
  const [createOpen, setCreateOpen] = useState(false)
  const [deleteBook, setDeleteBook] = useState<LearnBook | null>(null)

  return (
    <>
      <Breadcrumbs items={[{ label: "Textbooks" }]} />
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        <PageHeader
          title="Textbooks"
          description="Textbook catalog for Learn With Zai. Upload PDFs, review draft chapters, then publish."
        >
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add textbook
          </Button>
        </PageHeader>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : books.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No textbooks yet"
            description="Create a catalog row for a grade and subject, then upload the English PDF."
            action={{ label: "Add textbook", onClick: () => setCreateOpen(true) }}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Board</TableHead>
                <TableHead>Grade</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Ingest</TableHead>
                <TableHead>Revision</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {books.map((book) => (
                <TableRow
                  key={book.id}
                  className="cursor-pointer"
                  onClick={() => router.push(`/textbooks/${book.id}`)}
                >
                  <TableCell className="font-medium">{book.title}</TableCell>
                  <TableCell className="uppercase">{book.board}</TableCell>
                  <TableCell>{book.grade}</TableCell>
                  <TableCell>{book.subject}</TableCell>
                  <TableCell>
                    <Badge variant={book.status === "published" ? "default" : "secondary"}>
                      {book.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <IngestStatus job={latestIngestJob(book)} />
                  </TableCell>
                  <TableCell>
                    {book.revision}
                    {book.draftRevision ? ` (draft ${book.draftRevision})` : ""}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={(e) => {
                        e.stopPropagation()
                        setDeleteBook(book)
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                      <span className="sr-only">Delete</span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </motion.div>
      <CreateBookDialog open={createOpen} onOpenChange={setCreateOpen} />
      <DeleteTextbookDialog
        open={!!deleteBook}
        onOpenChange={(open) => {
          if (!open) setDeleteBook(null)
        }}
        book={deleteBook}
      />
    </>
  )
}
