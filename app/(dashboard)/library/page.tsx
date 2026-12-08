"use client"

import { useEffect, useMemo, useState } from "react"
import { motion } from "framer-motion"
import { BookOpen, Search, Settings2, UserRound } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Breadcrumbs } from "@/components/shared/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DynamicDataTable, type ApiColumn } from "@/components/shared/dynamic-data-table"
import { EmptyState } from "@/components/shared/empty-state"
import { usePermission } from "@/hooks/use-permission"
import { useEnrollments } from "@/hooks/use-enrollments"
import { useTeachers } from "@/hooks/use-teachers"
import {
  useIssueLibraryCopy,
  useLibraryBorrower,
  useLibraryCopies,
  useLibraryIssues,
  useLibrarySettings,
  useMarkLibraryCopyLost,
  useRenewLibraryCopy,
  useReturnLibraryCopy,
} from "@/hooks/use-library"
import { LibrarySettingsDialog } from "@/components/library/settings-dialog"
import { unwrapList, type LibraryCopy, type LibraryIssue, type LibrarySettings } from "@/lib/api/library"
import type { Enrollment } from "@/lib/api/enrollments"
import type { Teacher } from "@/lib/api/teachers"

const issueColumns: ApiColumn[] = [
  { field: "accession", headerName: "Accession" },
  { field: "title", headerName: "Title" },
  { field: "borrowerName", headerName: "Borrower" },
  { field: "dueAt", headerName: "Due" },
  { field: "status", headerName: "Status" },
]

export default function LibraryDeskPage() {
  const canCirculate = usePermission("library:circulate")
  const canManage = usePermission("library:manage")
  const { data: settingsRes } = useLibrarySettings()
  const settings = ((settingsRes as { data?: LibrarySettings })?.data || settingsRes) as LibrarySettings | undefined
  const today = settings?.today

  const [tab, setTab] = useState<"today" | "overdue">("today")
  const [borrowerKind, setBorrowerKind] = useState<"student" | "staff">("student")
  const [personQuery, setPersonQuery] = useState("")
  const [debouncedPerson, setDebouncedPerson] = useState("")
  const [selectedEnrollment, setSelectedEnrollment] = useState<Enrollment | null>(null)
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null)
  const [accession, setAccession] = useState("")
  const [accessionLookup, setAccessionLookup] = useState("")
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setDebouncedPerson(personQuery.trim()), 300)
    return () => clearTimeout(t)
  }, [personQuery])

  const studentSearchOn = borrowerKind === "student" && debouncedPerson.length >= 2
  const staffSearchOn = borrowerKind === "staff" && debouncedPerson.length >= 2

  const { data: enrollments } = useEnrollments(
    studentSearchOn ? { search: debouncedPerson, status: "active" } : undefined,
    { enabled: studentSearchOn },
  )
  const { data: staffRows } = useTeachers(
    { search: debouncedPerson, status: "active" },
    { enabled: staffSearchOn },
  )
  const studentHits = studentSearchOn ? (enrollments || []) : []
  const staffHits = staffSearchOn ? (staffRows || []) : []

  const borrowerId = borrowerKind === "student" ? selectedEnrollment?.studentId : selectedTeacher?.id
  const { data: borrowerRes } = useLibraryBorrower(borrowerId ? borrowerKind : null, borrowerId)
  const borrower = ((borrowerRes as { data?: unknown })?.data || borrowerRes) as
    | { name: string; openIssues: LibraryIssue[] }
    | undefined

  const { data: copyRes } = useLibraryCopies(
    accessionLookup ? { accession: accessionLookup } : undefined,
  )
  const copies = unwrapList<LibraryCopy>(copyRes)
  const lookedUp = copies.find((c) => c.accessionNumber.toLowerCase() === accessionLookup.toLowerCase()) || copies[0]

  const issueFilters = tab === "today"
    ? (today ? { issuedOn: today } : undefined)
    : { status: "overdue", asOf: today }
  const { data: issueRes, isLoading: issuesLoading } = useLibraryIssues(issueFilters, {
    enabled: tab === "overdue" || Boolean(today),
  })
  const issues = unwrapList<LibraryIssue>(issueRes)

  const issueBook = useIssueLibraryCopy()
  const returnBook = useReturnLibraryCopy()
  const renewBook = useRenewLibraryCopy()
  const markLost = useMarkLibraryCopyLost()

  const selectedLabel = useMemo(() => {
    if (borrowerKind === "student" && selectedEnrollment) {
      const s = selectedEnrollment.student
      return `${s?.firstName || ""} ${s?.lastName || ""}`.trim() +
        (selectedEnrollment.grade?.gradeName ? ` · ${selectedEnrollment.grade.gradeName}` : "") +
        (selectedEnrollment.section?.sectionName ? ` ${selectedEnrollment.section.sectionName}` : "")
    }
    if (borrowerKind === "staff" && selectedTeacher) {
      return selectedTeacher.fullName + (selectedTeacher.employeeCode ? ` · ${selectedTeacher.employeeCode}` : "")
    }
    return ""
  }, [borrowerKind, selectedEnrollment, selectedTeacher])

  const submitAccession = async (e: React.FormEvent) => {
    e.preventDefault()
    const value = accession.trim()
    if (!value) return
    setAccessionLookup(value)
  }

  const doIssue = async () => {
    if (!lookedUp || !canCirculate) return
    if (borrowerKind === "student" && selectedEnrollment) {
      await issueBook.mutateAsync({ copyId: lookedUp.id, enrollmentId: selectedEnrollment.id })
    } else if (borrowerKind === "staff" && selectedTeacher) {
      await issueBook.mutateAsync({ copyId: lookedUp.id, teacherId: selectedTeacher.id })
    }
    setAccession("")
    setAccessionLookup("")
  }

  const renderIssueCell = ({ row, field }: { row: LibraryIssue; field: string }) => {
    if (field === "accession") return <span className="font-medium">{row.copy?.accessionNumber}</span>
    if (field === "title") return <span>{row.copy?.title?.title}</span>
    if (field === "dueAt") return <span>{row.dueAt || "—"}</span>
    if (field === "status") return <Badge variant={row.status === "issued" ? "default" : "secondary"}>{row.status}</Badge>
    return undefined
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="space-y-6">
      <Breadcrumbs items={[{ label: "Library", href: "/library" }, { label: "Desk" }]} />
      <PageHeader title="Library desk" description="Search a student or staff member, then type an accession and press Enter.">
        {canManage ? (
          <Button variant="outline" onClick={() => setSettingsOpen(true)}>
            <Settings2 className="mr-2 h-4 w-4" />
            Loan policy
          </Button>
        ) : null}
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <div className="flex gap-2">
            <Button variant={borrowerKind === "student" ? "default" : "outline"} onClick={() => { setBorrowerKind("student"); setSelectedTeacher(null) }}>
              Student
            </Button>
            <Button variant={borrowerKind === "staff" ? "default" : "outline"} onClick={() => { setBorrowerKind("staff"); setSelectedEnrollment(null) }}>
              Staff
            </Button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              value={personQuery}
              onChange={(e) => setPersonQuery(e.target.value)}
              placeholder={borrowerKind === "student" ? "Name, admission, or roll" : "Staff name or employee code"}
            />
          </div>
          {studentSearchOn && studentHits.length > 0 ? (
            <div className="rounded-md border divide-y">
              {studentHits.slice(0, 8).map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-muted"
                  onClick={() => {
                    setSelectedEnrollment(row)
                    setPersonQuery("")
                    setDebouncedPerson("")
                  }}
                >
                  <span>{row.student?.firstName} {row.student?.lastName}</span>
                  <span className="text-muted-foreground">
                    {row.grade?.gradeName} {row.section?.sectionName} · roll {row.rollNumber || "—"}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
          {staffSearchOn && staffHits.length > 0 ? (
            <div className="rounded-md border divide-y">
              {staffHits.slice(0, 8).map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-muted"
                  onClick={() => {
                    setSelectedTeacher(row)
                    setPersonQuery("")
                    setDebouncedPerson("")
                  }}
                >
                  <span>{row.fullName}</span>
                  <span className="text-muted-foreground">{row.employeeCode || row.employeeType}</span>
                </button>
              ))}
            </div>
          ) : null}

          <form onSubmit={submitAccession} className="flex gap-2">
            <Input
              value={accession}
              onChange={(e) => setAccession(e.target.value)}
              placeholder="Accession number"
              autoComplete="off"
            />
            <Button type="submit" variant="secondary">Lookup</Button>
          </form>

          {lookedUp ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {lookedUp.accessionNumber} · {lookedUp.title?.title || "Copy"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Badge>{lookedUp.status}</Badge>
                {lookedUp.openIssue ? (
                  <p className="text-sm">
                    With {lookedUp.openIssue.borrowerName} · due {lookedUp.openIssue.dueAt}
                  </p>
                ) : null}
                {canCirculate && lookedUp.status === "available" && (selectedEnrollment || selectedTeacher) ? (
                  <Button onClick={doIssue} disabled={issueBook.isPending}>
                    Issue to {selectedLabel}
                  </Button>
                ) : null}
                {canCirculate && lookedUp.status === "issued" && lookedUp.openIssue ? (
                  <div className="flex gap-2">
                    <Button onClick={() => returnBook.mutate(lookedUp.openIssue!.id)} disabled={returnBook.isPending}>Return</Button>
                    <Button variant="outline" onClick={() => renewBook.mutate(lookedUp.openIssue!.id)} disabled={renewBook.isPending}>Renew</Button>
                    <Button variant="destructive" onClick={() => markLost.mutate(lookedUp.openIssue!.id)} disabled={markLost.isPending}>Lost</Button>
                  </div>
                ) : null}
                {lookedUp.status === "available" && !selectedEnrollment && !selectedTeacher ? (
                  <p className="text-sm text-muted-foreground">Select a student or staff member to issue this copy.</p>
                ) : null}
              </CardContent>
            </Card>
          ) : accessionLookup ? (
            <p className="text-sm text-muted-foreground">No copy matches {accessionLookup}.</p>
          ) : null}

          <Tabs value={tab} onValueChange={(v) => setTab(v as "today" | "overdue")}>
            <TabsList>
              <TabsTrigger value="today">Today</TabsTrigger>
              <TabsTrigger value="overdue">Overdue</TabsTrigger>
            </TabsList>
          </Tabs>
          {!issuesLoading && issues.length === 0 ? (
            <EmptyState icon={BookOpen} title={tab === "today" ? "No issues today" : "Nothing overdue"} description="The desk is clear." />
          ) : (
            <DynamicDataTable
              data={issues}
              apiColumns={issueColumns}
              renderCell={renderIssueCell}
              isLoading={issuesLoading}
              idField="id"
            />
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserRound className="h-4 w-4" />
              {selectedLabel || "No borrower selected"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!borrowerId ? (
              <p className="text-sm text-muted-foreground">Search and select someone to see open books.</p>
            ) : !borrower?.openIssues?.length ? (
              <p className="text-sm text-muted-foreground">No open books.</p>
            ) : (
              borrower.openIssues.map((issue) => (
                <div key={issue.id} className="rounded-md border p-3 text-sm space-y-2">
                  <p className="font-medium">{issue.copy?.title?.title}</p>
                  <p className="text-muted-foreground">{issue.copy?.accessionNumber} · due {issue.dueAt}</p>
                  {canCirculate ? (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => returnBook.mutate(issue.id)}>Return</Button>
                      <Button size="sm" variant="outline" onClick={() => renewBook.mutate(issue.id)}>Renew</Button>
                      <Button size="sm" variant="destructive" onClick={() => markLost.mutate(issue.id)}>Lost</Button>
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
      <LibrarySettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </motion.div>
  )
}
