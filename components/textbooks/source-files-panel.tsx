"use client"

import { useEffect, useState } from "react"
import { ArrowDown, ArrowUp, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  ingestIsActive,
  latestIngestJob,
  learnCatalogApi,
  learnIngestApi,
  type LearnBook,
} from "@/lib/api/learn"
import { toast } from "sonner"
import { useQueryClient } from "@tanstack/react-query"

function moveRow<T>(rows: T[], index: number, delta: number) {
  const next = index + delta
  if (next < 0 || next >= rows.length) return rows
  const copy = [...rows]
  const [item] = copy.splice(index, 1)
  copy.splice(next, 0, item)
  return copy
}

export function SourceFilesPanel({ book }: { book: LearnBook }) {
  const qc = useQueryClient()
  const [rows, setRows] = useState(book.sourceFiles || [])
  const [busy, setBusy] = useState(false)
  const ingesting = ingestIsActive(latestIngestJob(book))

  useEffect(() => {
    setRows(book.sourceFiles || [])
  }, [book.sourceFiles])

  if (!rows.length) {
    return (
      <p className="text-sm text-muted-foreground">
        No PDFs yet. Use Upload PDFs to add one or more files in reading order.
      </p>
    )
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        Reading order for ingest. Reorder, then re-ingest. An in-progress job keeps the order it started with.
      </p>
      {rows.map((row, index) => (
        <div key={row.gcsUri} className="flex items-center gap-1 rounded-md border px-2 py-1.5">
          <span className="w-5 shrink-0 text-xs text-muted-foreground">{index + 1}</span>
          <span className="min-w-0 flex-1 truncate text-sm">{row.filename}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            disabled={ingesting || busy || index === 0}
            onClick={() => setRows((current) => moveRow(current, index, -1))}
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            disabled={ingesting || busy || index === rows.length - 1}
            onClick={() => setRows((current) => moveRow(current, index, 1))}
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </Button>
        </div>
      ))}
      <Button
        variant="outline"
        size="sm"
        disabled={ingesting || busy}
        onClick={async () => {
          setBusy(true)
          try {
            await learnCatalogApi.patchBook(book.id, { sourceFiles: rows })
            const job = await learnIngestApi.start({
              bookId: book.id,
              gcsUri: rows[0]?.gcsUri,
              files: rows,
              replaceDraft: true,
            })
            toast.success(`Ingest ${job.status || "queued"}`)
            qc.invalidateQueries({ queryKey: ["learn-books", book.id] })
            qc.invalidateQueries({ queryKey: ["learn-books"] })
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not re-ingest")
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
        Re-ingest in this order
      </Button>
    </div>
  )
}
