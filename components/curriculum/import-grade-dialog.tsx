"use client"

import { useState } from "react"
import { Loader2, Upload } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { useImportPlatformGrade } from "@/hooks/use-platform-syllabus"
import type { GradeImportResult } from "@/lib/api/platform-syllabus"

export function ImportGradeDialog({
  open,
  onOpenChange,
  gradeId,
  gradeName,
  syllabusId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  gradeId: string
  gradeName: string
  syllabusId: string
}) {
  const importGrade = useImportPlatformGrade()
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<GradeImportResult | null>(null)

  const reset = () => {
    setFile(null)
    setResult(null)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset()
        onOpenChange(next)
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload {gradeName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <p className="text-muted-foreground">
            This file applies to <strong className="text-foreground">{gradeName}</strong> only.
            Columns: <code>subject</code>, <code>unit</code>, <code>topic</code>. Existing names are
            merged; nothing is deleted.
          </p>
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-8 text-center hover:bg-muted/40">
            <Upload className="h-5 w-5 text-muted-foreground" />
            <span className="font-medium">{file ? file.name : "Drop a file or click to browse"}</span>
            <span className="text-xs text-muted-foreground">.xlsx, .xls, or .csv</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="sr-only"
              onChange={(e) => {
                setResult(null)
                setFile(e.target.files?.[0] || null)
              }}
            />
          </label>
          {result ? (
            <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs">
              <p>
                {result.summary.created} created · {result.summary.skipped} skipped ·{" "}
                {result.summary.failed} failed
              </p>
              {result.errors.slice(0, 5).map((err) => (
                <p key={`${err.row}-${err.error}`} className="text-destructive">
                  Row {err.row}: {err.error}
                </p>
              ))}
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button
            disabled={!file || importGrade.isPending}
            onClick={async () => {
              if (!file) return
              const data = await importGrade.mutateAsync({ gradeId, syllabusId, file })
              setResult(data)
            }}
          >
            {importGrade.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Import grade
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
