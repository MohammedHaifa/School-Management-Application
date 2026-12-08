"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Download } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DynamicDataTable, type ApiColumn } from "@/components/shared/dynamic-data-table"
import {
  useLibraryAccessionReport,
  useLibraryIssuedReport,
  useLibraryOverdueReport,
} from "@/hooks/use-library"
import { unwrapList } from "@/lib/api/library"

const accessionColumns: ApiColumn[] = [
  { field: "accessionNumber", headerName: "Accession" },
  { field: "title", headerName: "Title" },
  { field: "author", headerName: "Author" },
  { field: "category", headerName: "Category" },
  { field: "status", headerName: "Status" },
]

const issueColumns: ApiColumn[] = [
  { field: "accession", headerName: "Accession" },
  { field: "title", headerName: "Title" },
  { field: "borrowerName", headerName: "Borrower" },
  { field: "class", headerName: "Class" },
  { field: "dueAt", headerName: "Due" },
]

function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return
  const headers = Object.keys(rows[0])
  const lines = [
    headers.join(","),
    ...rows.map((row) =>
      headers.map((key) => `"${String(row[key] ?? "").replace(/"/g, '""')}"`).join(","),
    ),
  ]
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export default function LibraryReportsPage() {
  const [tab, setTab] = useState("accession")
  const accession = useLibraryAccessionReport()
  const issued = useLibraryIssuedReport()
  const overdue = useLibraryOverdueReport()

  const accessionRows = unwrapList<Record<string, unknown>>(accession.data)
  const issuedRows = unwrapList<any>(issued.data)
  const overdueRows = unwrapList<any>(overdue.data)

  const issueRender = ({ row, field }: { row: any; field: string }) => {
    if (field === "accession") return <span>{row.copy?.accessionNumber}</span>
    if (field === "title") return <span>{row.copy?.title?.title}</span>
    if (field === "class") return <span>{[row.gradeName, row.sectionName].filter(Boolean).join(" ") || row.employeeCode || "—"}</span>
    return undefined
  }

  const currentRows = tab === "accession" ? accessionRows : tab === "issued" ? issuedRows : overdueRows
  const loading = tab === "accession" ? accession.isLoading : tab === "issued" ? issued.isLoading : overdue.isLoading

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <Breadcrumbs items={[{ label: "Library", href: "/library" }, { label: "Reports" }]} />
      <PageHeader title="Library reports" description="Accession list, currently issued, and overdue — the paper registers.">
        <Button
          variant="outline"
          onClick={() => downloadCsv(`library-${tab}.csv`, currentRows as Record<string, unknown>[])}
        >
          <Download className="mr-2 h-4 w-4" />
          CSV
        </Button>
      </PageHeader>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="accession">Accession</TabsTrigger>
          <TabsTrigger value="issued">Issued</TabsTrigger>
          <TabsTrigger value="overdue">Overdue</TabsTrigger>
        </TabsList>
      </Tabs>
      <DynamicDataTable
        data={currentRows}
        apiColumns={tab === "accession" ? accessionColumns : issueColumns}
        renderCell={tab === "accession" ? undefined : issueRender}
        isLoading={loading}
        idField={tab === "accession" ? "accessionNumber" : "id"}
      />
    </motion.div>
  )
}
