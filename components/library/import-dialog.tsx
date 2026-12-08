"use client"

import { useState } from "react"
import { Upload } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useImportLibraryAccessions } from "@/hooks/use-library"
import type { LibraryImportResult } from "@/lib/api/library"

const TEMPLATE_COLUMNS = [
  "accessionNumber", "title", "author", "publisher", "year", "isbn",
  "category", "callNumber", "price", "source", "acquiredOn", "language",
]

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function LibraryImportDialog({ open, onOpenChange }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<LibraryImportResult | null>(null)
  const importer = useImportLibraryAccessions()

  const downloadTemplate = () => {
    const header = TEMPLATE_COLUMNS.join(",")
    const sample = "A-001,Grammar,R.K. Sharma,NCERT,2019,,Textbook,,,purchase,2019-06-01,"
    const blob = new Blob([`${header}\n${sample}\n`], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "library-accession-template.csv"
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const runPreview = async () => {
    if (!file) return
    const result = await importer.mutateAsync({ file, preview: true })
    setPreview(result)
  }

  const runImport = async () => {
    if (!file) return
    const result = await importer.mutateAsync({ file, preview: false })
    if (result.ok) {
      setFile(null)
      setPreview(null)
      onOpenChange(false)
    } else {
      setPreview(result)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) { setPreview(null); setFile(null) }; onOpenChange(next) }}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Upload className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>Import accession register</DialogTitle>
              <DialogDescription>
                Headers must match the template exactly. Preview first — nothing is written until you import.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <div className="space-y-4">
          <Button type="button" variant="outline" size="sm" onClick={downloadTemplate}>
            Download CSV template
          </Button>
          <Input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={(e) => {
              setFile(e.target.files?.[0] || null)
              setPreview(null)
            }}
          />
          {preview ? (
            <div className="max-h-48 overflow-auto rounded-md border p-3 text-sm">
              {preview.ok ? (
                <p>{preview.previewCount ?? 0} rows ready to import.</p>
              ) : (
                <ul className="space-y-1 text-destructive">
                  {preview.errors.slice(0, 20).map((err) => (
                    <li key={`${err.row}-${err.code}`}>
                      Row {err.row}: {err.message}
                      {err.accessionNumber ? ` (${err.accessionNumber})` : ""}
                    </li>
                  ))}
                  {preview.errors.length > 20 ? <li>…and {preview.errors.length - 20} more</li> : null}
                </ul>
              )}
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" variant="secondary" disabled={!file || importer.isPending} onClick={runPreview}>
            Preview
          </Button>
          <Button type="button" disabled={!file || importer.isPending || (preview != null && !preview.ok)} onClick={runImport}>
            {importer.isPending ? "Working…" : "Import"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
