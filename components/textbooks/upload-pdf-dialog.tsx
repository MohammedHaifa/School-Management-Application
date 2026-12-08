"use client"

import { useEffect, useState } from "react"
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  learnIngestApi,
  type LearnChapterMapRow,
  type LearnSourceFile,
} from "@/lib/api/learn"
import { toast } from "sonner"
import { useQueryClient } from "@tanstack/react-query"

const MAX_FILES = 20
const MAX_BYTES = 150 * 1024 * 1024

type FileRow = {
  id: string
  filename: string
  gcsUri?: string
  file?: File
}

function parseChapterMap(raw: string): LearnChapterMapRow[] | undefined {
  const text = raw.trim()
  if (!text) return undefined
  const rows: LearnChapterMapRow[] = []
  for (const line of text.split("\n")) {
    const parts = line.split(",").map((p) => p.trim())
    if (parts.length < 4) continue
    rows.push({
      number: Number(parts[0]),
      title: parts[1],
      startPage: Number(parts[2]),
      endPage: Number(parts[3]),
    })
  }
  return rows.length ? rows : undefined
}

function moveRow(rows: FileRow[], index: number, delta: number) {
  const next = index + delta
  if (next < 0 || next >= rows.length) return rows
  const copy = [...rows]
  const [item] = copy.splice(index, 1)
  copy.splice(next, 0, item)
  return copy
}

export function UploadPdfDialog({
  open,
  onOpenChange,
  bookId,
  existingFiles = [],
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  bookId: string
  existingFiles?: LearnSourceFile[]
}) {
  const qc = useQueryClient()
  const [rows, setRows] = useState<FileRow[]>([])
  const [mapText, setMapText] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) {
      setRows([])
      setMapText("")
      return
    }
    setRows(
      existingFiles.map((file, index) => ({
        id: file.gcsUri || `existing-${index}`,
        filename: file.filename,
        gcsUri: file.gcsUri,
      })),
    )
    // Seed only when the dialog opens so polling does not reset order.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-3 p-4 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload PDFs</DialogTitle>
        </DialogHeader>
        <div className="grid gap-2">
          <p className="text-xs text-muted-foreground">
            Add one or more PDFs for this textbook. Order is the reading order (Part 1, Part 2).
            You can reorder after ingest and run ingest again.
          </p>
          <div className="grid gap-1">
            {rows.map((row, index) => (
              <div key={row.id} className="flex items-center gap-1 rounded-md border px-2 py-1">
                <span className="w-5 shrink-0 text-xs text-muted-foreground">{index + 1}</span>
                <span className="min-w-0 flex-1 truncate text-sm">{row.filename}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  disabled={index === 0 || busy}
                  onClick={() => setRows((current) => moveRow(current, index, -1))}
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  disabled={index === rows.length - 1 || busy}
                  onClick={() => setRows((current) => moveRow(current, index, 1))}
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-destructive"
                  disabled={busy}
                  onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
          <Label htmlFor="learn-pdf" className="inline-flex cursor-pointer items-center gap-1 text-xs text-primary">
            <Plus className="h-3.5 w-3.5" />
            Add PDFs
          </Label>
          <Input
            id="learn-pdf"
            className="hidden"
            type="file"
            accept="application/pdf"
            multiple
            onChange={(e) => {
              const picked = Array.from(e.target.files || [])
              e.target.value = ""
              setRows((current) => {
                const next = [...current]
                for (const file of picked) {
                  if (next.length >= MAX_FILES) {
                    toast.error(`At most ${MAX_FILES} PDFs per textbook.`)
                    break
                  }
                  if (file.size > MAX_BYTES) {
                    toast.error(`${file.name} is larger than 150 MB.`)
                    continue
                  }
                  next.push({ id: `${file.name}-${file.size}-${file.lastModified}`, filename: file.name, file })
                }
                return next
              })
            }}
          />

          <div className="grid gap-1">
            <Label htmlFor="learn-map" className="text-xs">Optional chapter map</Label>
            <Textarea
              id="learn-map"
              className="min-h-[4.5rem] text-xs"
              placeholder={"1, Matter in Our Surroundings, 1, 18\n2, Is Matter Around Us Pure, 19, 40"}
              value={mapText}
              onChange={(e) => setMapText(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Combined page numbers across files in this order. Leave empty to use the PDF TOC.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={busy || rows.length === 0}
            onClick={async () => {
              setBusy(true)
              try {
                const files: LearnSourceFile[] = []
                for (const row of rows) {
                  if (row.gcsUri) {
                    files.push({ gcsUri: row.gcsUri, filename: row.filename })
                    continue
                  }
                  if (!row.file) continue
                  const signed = await learnIngestApi.presign({
                    bookId,
                    filename: row.file.name,
                    contentType: "application/pdf",
                    size: row.file.size,
                  })
                  const put = await fetch(signed.uploadUrl, {
                    method: "PUT",
                    headers: signed.headers,
                    body: row.file,
                  })
                  if (!put.ok) {
                    throw new Error(`GCS upload failed for ${row.filename} (${put.status})`)
                  }
                  files.push({ gcsUri: signed.gcsUri, filename: row.filename })
                }
                if (!files.length) {
                  throw new Error("Add at least one PDF.")
                }
                const job = await learnIngestApi.start({
                  bookId,
                  gcsUri: files[0].gcsUri,
                  files,
                  replaceDraft: true,
                  chapterMap: parseChapterMap(mapText),
                })
                toast.success(`Ingest ${job.status || "queued"}`)
                qc.invalidateQueries({ queryKey: ["learn-books", bookId] })
                qc.invalidateQueries({ queryKey: ["learn-books"] })
                onOpenChange(false)
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Upload failed")
              } finally {
                setBusy(false)
              }
            }}
          >
            {busy ? "Uploading…" : "Upload and ingest"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
