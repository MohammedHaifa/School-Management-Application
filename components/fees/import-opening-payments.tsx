"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from "lucide-react"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "@/components/ui/sonner"
import { useAcademicYears } from "@/hooks/use-academic-years"
import { useImportOpeningPayments } from "@/hooks/use-fees"
import { usePermissionsLoaded } from "@/hooks/use-permission"
import type { OpeningPaymentImportResult } from "@/lib/api/opening-payments"
import { OPENING_PAYMENT_TEMPLATE } from "@/lib/fees/opening-payment-format.js"
import { usePermissionStore } from "@/stores/permission-store"

const MAX_BYTES = 5 * 1024 * 1024
const FILE_TYPES = [".xlsx", ".xls", ".csv"]

function rupees(amount: number) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`
}

function downloadTemplate() {
  const blob = new Blob([OPENING_PAYMENT_TEMPLATE], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = "opening-payments-template.csv"
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function ImportOpeningPayments() {
  const router = useRouter()
  const permissionsLoaded = usePermissionsLoaded()
  const canImport = usePermissionStore((state) => state.hasPermission("fee-payments:collect"))
  const { data: academicYearsData, isLoading: yearsLoading } = useAcademicYears()
  const years = ((academicYearsData as { data?: { rows?: Array<{ id: string; name: string; status: string }> } })?.data
    ?.rows || []) as Array<{ id: string; name: string; status: string }>

  const [academicYearId, setAcademicYearId] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [preview, setPreview] = useState<OpeningPaymentImportResult | null>(null)
  const [committed, setCommitted] = useState<OpeningPaymentImportResult | null>(null)
  const [reading, setReading] = useState(false)
  const requestId = useRef(0)
  const importer = useImportOpeningPayments()

  const activeYear = years.find((year) => year.status === "active") || null
  const yearId = years.some((year) => year.id === academicYearId) ? academicYearId : activeYear?.id || ""
  const year = years.find((item) => item.id === yearId) || null
  const yearReady = year?.status === "active"

  const readFile = async (nextFile: File, nextYearId: string) => {
    const id = ++requestId.current
    setPreview(null)
    setCommitted(null)
    setReading(true)
    try {
      const result = await importer.mutateAsync({ file: nextFile, academicYearId: nextYearId, preview: true })
      if (requestId.current === id) setPreview(result)
    } catch {
      if (requestId.current === id) setPreview(null)
    } finally {
      if (requestId.current === id) setReading(false)
    }
  }

  const handleFile = (nextFile: File | null) => {
    if (!nextFile) {
      requestId.current += 1
      setFile(null)
      setPreview(null)
      setCommitted(null)
      setReading(false)
      return
    }
    const extension = `.${nextFile.name.split(".").pop()?.toLowerCase()}`
    if (!FILE_TYPES.includes(extension)) {
      toast.error("Please upload an Excel (.xlsx, .xls) or CSV (.csv) file.")
      return
    }
    if (nextFile.size > MAX_BYTES) {
      toast.error("File size must be 5 MB or smaller.")
      return
    }
    setFile(nextFile)
    if (!yearReady || !yearId) {
      setPreview(null)
      toast.error("Choose the active academic year before importing payments.")
      return
    }
    void readFile(nextFile, yearId)
  }

  const handleYearChange = (nextYearId: string) => {
    setAcademicYearId(nextYearId)
    const nextYear = years.find((item) => item.id === nextYearId)
    if (!file) return
    if (nextYear?.status !== "active") {
      requestId.current += 1
      setPreview(null)
      setReading(false)
      return
    }
    void readFile(file, nextYearId)
  }

  const handleImport = async () => {
    if (!file || !yearId || !preview || preview.summary.writes === 0) return
    try {
      const result = await importer.mutateAsync({ file, academicYearId: yearId, preview: false })
      setCommitted(result)
      setPreview(null)
    } catch {
      // The mutation reports the error.
    }
  }

  if (!permissionsLoaded || yearsLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!canImport) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => router.push("/fee-payments")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Collect Fees
        </Button>
        <p className="text-sm text-muted-foreground">Importing payments needs permission to collect fees.</p>
      </div>
    )
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <Breadcrumbs items={[{ label: "Collect Fees", href: "/fee-payments" }, { label: "Import payments" }]} />
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push("/fee-payments")} aria-label="Back to Collect Fees">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Import payments</h1>
          <p className="text-sm text-muted-foreground">
            Record money already collected. Nothing is saved until you confirm.
          </p>
        </div>
      </div>

      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle>Upload payments</CardTitle>
          <CardDescription>
            Parents are not notified. Payments use the date in the sheet. The section fee and its terms must already exist. A student with no custom fee uses that section default, including transport or hostel when they have opted in.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {committed ? (
            <CommittedResult
              result={committed}
              onReset={() => {
                requestId.current += 1
                setFile(null)
                setCommitted(null)
                setPreview(null)
              }}
            />
          ) : (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="opening-payment-year">
                  Academic year
                </label>
                <Select value={yearId || undefined} onValueChange={handleYearChange}>
                  <SelectTrigger id="opening-payment-year">
                    <SelectValue placeholder="Select academic year" />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name} {item.status === "active" ? "(Active)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {year && year.status !== "active" ? (
                  <p className="text-sm text-amber-600">
                    {year.name} is not the active year. Choose the active academic year before importing payments.
                  </p>
                ) : null}
                {!year ? (
                  <p className="text-sm text-amber-600">Create an active academic year before importing payments.</p>
                ) : null}
              </div>

              <div className="text-center">
                <Upload className="mx-auto mb-3 h-12 w-12 text-primary" />
                <h2 className="text-xl font-semibold">Upload payments file</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Upload an Excel or CSV file. Choosing a file reads it straight away.
                </p>
              </div>

              <div className="flex justify-center">
                <Button variant="outline" size="sm" onClick={downloadTemplate}>
                  <Download className="mr-2 h-4 w-4" />
                  Download Template CSV
                </Button>
              </div>
              <p className="text-center text-xs text-muted-foreground">
                Identify the student with admission_number, or with grade, section, and roll_number when the admission number is blank. amount_paid can be blank when the row only records a concession. Leave term blank to fill the oldest terms first. Leave paid_on blank to use the term due date. Concession is a rupee amount, once per student for the year.
              </p>

              <div
                className={`relative rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
                  dragOver
                    ? "border-primary bg-primary/5"
                    : "border-muted-foreground/25 hover:border-muted-foreground/50"
                } ${file ? "bg-muted/30" : ""}`}
                onDragOver={(event) => {
                  event.preventDefault()
                  setDragOver(true)
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(event) => {
                  event.preventDefault()
                  setDragOver(false)
                  handleFile(event.dataTransfer.files[0] || null)
                }}
              >
                {file ? (
                  <div className="space-y-2">
                    <FileSpreadsheet className="mx-auto h-10 w-10 text-primary" />
                    <p className="text-sm font-medium">{file.name}</p>
                    <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
                    {reading ? (
                      <p className="inline-flex items-center justify-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Reading the payments…
                      </p>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleFile(null)}
                      className="text-muted-foreground"
                      disabled={importer.isPending && !reading}
                    >
                      <X className="mr-1 h-3 w-3" />
                      Remove
                    </Button>
                  </div>
                ) : (
                  <label className="block cursor-pointer space-y-2">
                    <FileSpreadsheet className="mx-auto h-10 w-10 text-muted-foreground/50" />
                    <p className="text-sm text-muted-foreground">
                      Drag & drop your file here, or <span className="text-primary hover:underline">browse</span>
                    </p>
                    <p className="text-xs text-muted-foreground/60">Supports .xlsx, .xls, .csv (max 5 MB)</p>
                    <input
                      type="file"
                      className="hidden"
                      accept=".xlsx,.xls,.csv"
                      onChange={(event) => {
                        handleFile(event.target.files?.[0] || null)
                        event.target.value = ""
                      }}
                    />
                  </label>
                )}
              </div>

              {preview ? <PreviewResult result={preview} /> : null}

              <div className="flex justify-between">
                <Button variant="outline" onClick={() => router.push("/fee-payments")} disabled={importer.isPending}>
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back
                </Button>
                <Button
                  onClick={handleImport}
                  disabled={!file || !yearReady || reading || importer.isPending || !preview || preview.summary.writes === 0}
                >
                  {importer.isPending && !reading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Importing...
                    </>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" />
                      Start Import
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}

function PreviewResult({ result }: { result: OpeningPaymentImportResult }) {
  const { summary } = result
  const extraPayments = Math.max(0, result.payments.length - 8)
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-4">
        <Card className="text-center">
          <CardHeader className="pb-2">
            <CardTitle className="text-2xl">{summary.ready}</CardTitle>
            <CardDescription>Ready</CardDescription>
          </CardHeader>
        </Card>
        <Card className="text-center">
          <CardHeader className="pb-2">
            <CardTitle className="text-2xl text-emerald-600">{summary.unchanged}</CardTitle>
            <CardDescription>Already imported</CardDescription>
          </CardHeader>
        </Card>
        <Card className="text-center">
          <CardHeader className="pb-2">
            <CardTitle className="text-2xl text-destructive">{summary.skipped}</CardTitle>
            <CardDescription>Skipped</CardDescription>
          </CardHeader>
        </Card>
      </div>
      {summary.ready > 0 ? (
        <p className="text-sm">
          {rupees(summary.amount)} across {summary.ready} payment{summary.ready === 1 ? "" : "s"}.
        </p>
      ) : null}
      {summary.concessions > 0 ? (
        <p className="text-sm">
          {summary.concessions} concession{summary.concessions === 1 ? "" : "s"} will be saved.
        </p>
      ) : null}
      {(summary.defaults || 0) > 0 ? (
        <p className="text-sm">
          {summary.defaults} student{summary.defaults === 1 ? "" : "s"} will use the section default.
        </p>
      ) : null}
      {result.payments.slice(0, 8).map((payment, index) => (
        <p key={`${payment.row}-${payment.termName}-${index}`} className="text-sm text-muted-foreground">
          {payment.studentName} · {payment.termName} · {rupees(payment.amount)}
        </p>
      ))}
      {extraPayments > 0 ? (
        <p className="text-xs text-muted-foreground">and {extraPayments} more payments</p>
      ) : null}
      {result.concessions.map((concession) => (
        <p key={`${concession.studentName}-${concession.amount}`} className="text-sm text-muted-foreground">
          {concession.studentName} · concession {rupees(concession.amount)}
          {concession.reason ? ` · ${concession.reason}` : ""}
        </p>
      ))}
      {summary.writes === 0 ? <p className="text-sm">Nothing new to import.</p> : null}
      <ReasonList title="Skipped" items={result.skipped} tone="destructive" />
      <ReasonList title="Already imported" items={result.unchanged} tone="muted" />
    </div>
  )
}

function ReasonList({
  title,
  items,
  tone,
}: {
  title: string
  items: Array<{ row: number; message: string }>
  tone: "destructive" | "muted"
}) {
  if (items.length === 0) return null
  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      <CardContent className="max-h-80 space-y-2 overflow-auto p-4 pt-0 text-sm">
        {items.map((item, index) => (
          <p key={`${item.row}-${index}`} className={tone === "destructive" ? "text-destructive" : "text-muted-foreground"}>
            Row {item.row}: {item.message}
          </p>
        ))}
      </CardContent>
    </Card>
  )
}

function CommittedResult({ result, onReset }: { result: OpeningPaymentImportResult; onReset: () => void }) {
  const saved = result.summary.ready
  const concessions = result.summary.concessions
  const skipped = result.summary.skipped
  const parts = [
    saved ? `${saved} payment${saved === 1 ? "" : "s"}` : "",
    concessions ? `${concessions} concession${concessions === 1 ? "" : "s"}` : "",
  ].filter(Boolean)
  return (
    <div className="space-y-6">
      <div className="text-center">
        <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-emerald-500" />
        <h2 className="text-xl font-semibold">Import complete</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {parts.length > 0
            ? `Saved ${parts.join(" and ")}${skipped ? `. ${skipped} rows were skipped.` : "."}`
            : "Nothing new was saved."}
        </p>
        {saved > 0 ? <p className="mt-1 text-sm text-muted-foreground">{rupees(result.summary.amount)} recorded.</p> : null}
        {(result.summary.defaults || 0) > 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">
            {result.summary.defaults} student{result.summary.defaults === 1 ? "" : "s"} used the section default.
          </p>
        ) : null}
      </div>
      {skipped > 0 ? (
        <div className="space-y-3">
          <div className="flex items-start gap-2 text-sm text-amber-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>Skipped rows were not saved. Fix those in the file and import again, or enter them by hand.</p>
          </div>
          <ReasonList title="Skipped" items={result.skipped} tone="destructive" />
        </div>
      ) : null}
      <div className="flex justify-center gap-3">
        <Button variant="outline" onClick={onReset}>
          Import another
        </Button>
        <Button asChild>
          <Link href="/fee-payments">Open Collect Fees</Link>
        </Button>
      </div>
    </div>
  )
}
