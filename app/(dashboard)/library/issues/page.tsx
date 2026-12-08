"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { BookOpen } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DynamicDataTable, type ApiColumn } from "@/components/shared/dynamic-data-table"
import { EmptyState } from "@/components/shared/empty-state"
import { useLibraryIssues } from "@/hooks/use-library"
import { unwrapList, type LibraryIssue } from "@/lib/api/library"

const apiColumns: ApiColumn[] = [
  { field: "accession", headerName: "Accession" },
  { field: "title", headerName: "Title" },
  { field: "borrowerName", headerName: "Borrower" },
  { field: "class", headerName: "Class" },
  { field: "issuedOn", headerName: "Issued" },
  { field: "dueAt", headerName: "Due" },
  { field: "status", headerName: "Status" },
]

export default function LibraryIssuesPage() {
  const [status, setStatus] = useState("issued")
  const { data, isLoading } = useLibraryIssues({ status })
  const rows = unwrapList<LibraryIssue>(data)

  const renderCell = ({ row, field }: { row: LibraryIssue; field: string }) => {
    if (field === "accession") return <span className="font-medium">{row.copy?.accessionNumber}</span>
    if (field === "title") return <span>{row.copy?.title?.title}</span>
    if (field === "class") {
      const label = [row.gradeName, row.sectionName].filter(Boolean).join(" ")
      return <span>{label || row.employeeCode || "—"}</span>
    }
    if (field === "status") return <Badge variant="secondary">{row.status}</Badge>
    return undefined
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <Breadcrumbs items={[{ label: "Library", href: "/library" }, { label: "Issues" }]} />
      <PageHeader title="Issue register" description="Open, overdue, returned, and lost copies." />
      <Tabs value={status} onValueChange={setStatus}>
        <TabsList>
          <TabsTrigger value="issued">Open</TabsTrigger>
          <TabsTrigger value="overdue">Overdue</TabsTrigger>
          <TabsTrigger value="returned">Returned</TabsTrigger>
          <TabsTrigger value="lost">Lost</TabsTrigger>
        </TabsList>
      </Tabs>
      {!isLoading && rows.length === 0 ? (
        <EmptyState icon={BookOpen} title="No issues" description="Nothing in this filter." />
      ) : (
        <DynamicDataTable
          data={rows}
          apiColumns={apiColumns}
          renderCell={renderCell}
          isLoading={isLoading}
          idField="id"
        />
      )}
    </motion.div>
  )
}
