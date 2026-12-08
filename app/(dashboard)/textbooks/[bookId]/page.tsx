"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Loader2 } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { UploadPdfDialog } from "@/components/textbooks/upload-pdf-dialog"
import { SourceFilesPanel } from "@/components/textbooks/source-files-panel"
import { DeleteTextbookDialog } from "@/components/textbooks/delete-textbook-dialog"
import { IngestStatus } from "@/components/textbooks/ingest-status"
import { useLearnBook, useLearnBookAction } from "@/hooks/use-learn-catalog"
import { latestIngestJob, learnIngestApi } from "@/lib/api/learn"
import { toast } from "sonner"

export default function TextbookDetailPage() {
  const { bookId } = useParams<{ bookId: string }>()
  const router = useRouter()
  const { data: book, isLoading, isError } = useLearnBook(bookId)
  const action = useLearnBookAction()
  const [uploadOpen, setUploadOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const lastJob = latestIngestJob(book)
  const gcsUri = book?.sourceFiles?.[0]?.gcsUri || lastJob?.gcsUri

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Textbooks", href: "/textbooks" },
          { label: book?.title || "Book" },
        ]}
      />
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : isError || !book ? (
          <div className="space-y-3 py-10 text-center">
            <p className="text-sm text-muted-foreground">
              This textbook was not found. It may have been deleted. Open the list and pick the current book.
            </p>
            <Button variant="outline" onClick={() => router.push("/textbooks")}>
              Back to textbooks
            </Button>
          </div>
        ) : (
          <>
            <PageHeader
              title={book.title}
              description={`${book.board.toUpperCase()} · Grade ${book.grade} · ${book.subject} · ${book.edition || "no edition"}`}
            >
              <Button variant="outline" onClick={() => router.push("/textbooks")}>
                Back
              </Button>
              <Button onClick={() => setUploadOpen(true)}>Upload PDFs</Button>
              {book.draftRevision ? (
                <Button
                  onClick={() => action.mutate({ id: book.id, action: "publish" })}
                  disabled={action.isPending}
                >
                  Publish
                </Button>
              ) : null}
              {book.status === "published" ? (
                <Button
                  variant="outline"
                  onClick={() => action.mutate({ id: book.id, action: "unpublish" })}
                  disabled={action.isPending}
                >
                  Unpublish
                </Button>
              ) : null}
              {book.revision > 1 ? (
                <Button
                  variant="outline"
                  onClick={() => action.mutate({ id: book.id, action: "rollback" })}
                  disabled={action.isPending}
                >
                  Rollback
                </Button>
              ) : null}
              <Button
                variant="outline"
                onClick={() => action.mutate({ id: book.id, action: "reindex" })}
                disabled={action.isPending}
              >
                Reindex
              </Button>
              <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
                Delete
              </Button>
              {gcsUri ? (
                <Button
                  variant="outline"
                  onClick={async () => {
                    try {
                      const { url } = await learnIngestApi.preview(gcsUri)
                      window.open(url, "_blank", "noopener,noreferrer")
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : "Preview failed")
                    }
                  }}
                >
                  Preview PDF
                </Button>
              ) : null}
            </PageHeader>

            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge variant={book.status === "published" ? "default" : "secondary"}>
                {book.status}
              </Badge>
              <span>revision {book.revision}</span>
              {book.draftRevision ? <span>draft {book.draftRevision}</span> : null}
              <IngestStatus job={lastJob} />
              {lastJob?.error ? (
                <span className="text-destructive">{lastJob.error}</span>
              ) : null}
            </div>

            <div>
              <h2 className="mb-3 text-lg font-semibold">PDFs</h2>
              <SourceFilesPanel book={book} />
            </div>

            <div>
              <h2 className="mb-3 text-lg font-semibold">Chapters</h2>
              {(book.chapters || []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No draft or published chapters yet. Upload a PDF to ingest.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>No.</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Pages</TableHead>
                      <TableHead>Revision</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(book.chapters || []).map((ch) => (
                      <TableRow key={ch.id}>
                        <TableCell>{ch.number}</TableCell>
                        <TableCell>{ch.title}</TableCell>
                        <TableCell>
                          {ch.startPage && ch.endPage ? `${ch.startPage}–${ch.endPage}` : "—"}
                        </TableCell>
                        <TableCell>{ch.revision}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </>
        )}
      </motion.div>
      <UploadPdfDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        bookId={bookId}
        existingFiles={book?.sourceFiles}
      />
      <DeleteTextbookDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        book={book ?? null}
        onDeleted={() => router.push("/textbooks")}
      />
    </>
  )
}
