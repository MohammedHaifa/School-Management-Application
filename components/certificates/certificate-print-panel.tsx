"use client"

import { useMemo, useState } from "react"
import { Download, Loader2, Printer } from "lucide-react"
import { HierarchicalFilter } from "@/components/shared/hierarchical-filter"
import { CertificatePreview } from "@/components/print/certificate-preview"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useActiveAcademicYear } from "@/hooks/use-academic-years"
import { useStudents } from "@/hooks/use-students"
import { printDocumentsApi } from "@/lib/api/print-documents"
import type { Student } from "@/lib/api/students"
import {
  formatCertificateDate,
  studentDisplayName,
  tokensFromStudent,
  type CertificateType,
} from "@/lib/print/certificate"
import type { PrintLetterheadConfig, PrintSchoolIdentity } from "@/lib/print/letterhead"
import { toast } from "sonner"

interface CertificatePrintPanelProps {
  types: CertificateType[]
  initialTypeId?: string | null
  school: PrintSchoolIdentity
  letterhead: PrintLetterheadConfig
}

export function CertificatePrintPanel({
  types,
  initialTypeId,
  school,
  letterhead,
}: CertificatePrintPanelProps) {
  const activeTypes = types.filter((type) => type.isActive)
  const [typeId, setTypeId] = useState(initialTypeId || activeTypes[0]?.id || "")
  const [courseId, setCourseId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")
  const [query, setQuery] = useState("")
  const [studentId, setStudentId] = useState<string | null>(null)
  const [printing, setPrinting] = useState(false)
  const [sampling, setSampling] = useState(false)

  const filters = useMemo(() => {
    const next: Record<string, string> = {}
    if (sectionId) next.sectionId = sectionId
    else if (gradeId) next.gradeId = gradeId
    else if (courseId) next.courseId = courseId
    else return undefined
    return next
  }, [sectionId, gradeId, courseId])

  const { data, isLoading } = useStudents(filters, { enabled: !!filters })
  const { data: activeYearResponse } = useActiveAcademicYear()
  const academicYear = activeYearResponse?.data?.name || null

  const students: Student[] = Array.isArray(data?.rows) ? data.rows : []
  const visible = students.filter((student) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    const name = studentDisplayName(student).toLowerCase()
    return name.includes(q) || (student.admissionNumber || "").toLowerCase().includes(q)
  })

  const selectedType = activeTypes.find((type) => type.id === typeId) || null
  const selectedStudent = students.find((student) => student.id === studentId) || null
  const tokens = selectedStudent
    ? tokensFromStudent({
        firstName: selectedStudent.firstName,
        middleName: selectedStudent.middleName,
        lastName: selectedStudent.lastName,
        admissionNumber: selectedStudent.admissionNumber,
        dateOfBirth: selectedStudent.dateOfBirth,
        gender: selectedStudent.gender,
        fatherName: selectedStudent.fatherName,
        motherName: selectedStudent.motherName,
        guardianName: selectedStudent.guardianName,
        gradeName: selectedStudent.grade?.name,
        sectionName: selectedStudent.section?.name,
        academicYear,
        schoolName: school.schoolName,
        issueDate: formatCertificateDate(new Date()),
      })
    : null

  const handlePrint = async () => {
    if (!typeId || !studentId) {
      toast.error("Select a certificate type and a student")
      return
    }
    try {
      setPrinting(true)
      await printDocumentsApi.certificate(typeId, studentId)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not print certificate")
    } finally {
      setPrinting(false)
    }
  }

  const handleSample = async () => {
    if (!typeId) {
      toast.error("Select a certificate type")
      return
    }
    try {
      setSampling(true)
      await printDocumentsApi.certificateSample(typeId)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not download sample")
    } finally {
      setSampling(false)
    }
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
      <Card className="overflow-hidden py-0">
        <CardHeader className="border-b px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-100 to-cyan-100 text-teal-800 ring-1 ring-teal-200/70">
              <Printer className="h-[18px] w-[18px]" />
            </div>
            <div>
              <CardTitle className="text-base">Print a certificate</CardTitle>
              <CardDescription className="mt-1 text-xs">
                Pick the type, then the student. Body tokens fill from their record.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5 px-5 py-5">
          <section className="space-y-2">
            <Label htmlFor="print-type">Certificate type</Label>
            {activeTypes.length ? (
              <select
                id="print-type"
                value={typeId}
                onChange={(event) => setTypeId(event.target.value)}
                className="border-input h-9 w-full rounded-md border bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {activeTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-sm text-muted-foreground">Create an active certificate type first.</p>
            )}
          </section>

          <section className="space-y-2">
            <Label>Student</Label>
            <p className="text-xs text-muted-foreground">Same grade / section filter used on the students roster.</p>
            <HierarchicalFilter
              filters={["courses", "grades", "sections"]}
              values={{ courseId, gradeId, sectionId }}
              onChange={(values) => {
                setCourseId(values.courseId || "")
                setGradeId(values.gradeId || "")
                setSectionId(values.sectionId || "")
                setStudentId(null)
              }}
              persistFilters={false}
              autoSelectFirst={false}
              compact
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name or admission no."
              disabled={!filters}
            />
            <div className="max-h-72 overflow-auto rounded-lg border">
              {!filters ? (
                <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                  Choose a course, grade, or section to load students.
                </p>
              ) : isLoading ? (
                <p className="flex items-center justify-center gap-2 px-3 py-8 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading students…
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Adm. no.</TableHead>
                      <TableHead>Class</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                          No students in this filter.
                        </TableCell>
                      </TableRow>
                    ) : (
                      visible.map((student) => {
                        const name = studentDisplayName(student)
                        const selected = student.id === studentId
                        return (
                          <TableRow
                            key={student.id}
                            className={selected ? "bg-indigo-50 hover:bg-indigo-50" : "cursor-pointer"}
                            onClick={() => setStudentId(student.id)}
                          >
                            <TableCell>
                              <div className="font-medium">{name || "—"}</div>
                              <div className="text-xs text-muted-foreground">{student.fatherName || "—"}</div>
                            </TableCell>
                            <TableCell>{student.admissionNumber || "—"}</TableCell>
                            <TableCell>
                              {[student.grade?.name, student.section?.name].filter(Boolean).join("–") || "—"}
                            </TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              )}
            </div>
          </section>
        </CardContent>
        <div className="flex items-center justify-between gap-3 border-t bg-muted/20 px-5 py-3.5">
          <p className="text-xs text-muted-foreground">
            {selectedType && selectedStudent
              ? `Ready: ${selectedType.name} for ${studentDisplayName(selectedStudent)}.`
              : "Select a student to enable print."}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={!typeId || sampling} onClick={handleSample}>
              <Download className="h-4 w-4" />
              {sampling ? "Preparing…" : "Download sample"}
            </Button>
            <Button type="button" size="sm" disabled={!typeId || !studentId || printing} onClick={handlePrint}>
              {printing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
              {printing ? "Preparing…" : "Print certificate"}
            </Button>
          </div>
        </div>
      </Card>

      <div className="space-y-3 xl:sticky xl:top-6">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Print preview</h3>
          <span className="text-xs text-muted-foreground">
            {selectedStudent
              ? `${studentDisplayName(selectedStudent)} · ${selectedStudent.admissionNumber || "—"}`
              : "Tokens stay as placeholders until a student is chosen"}
          </span>
        </div>
        <div className="overflow-hidden rounded-lg border bg-zinc-100 p-3 dark:bg-zinc-900">
          <CertificatePreview
            school={school}
            letterhead={letterhead}
            title={selectedType?.title || selectedType?.name || "Certificate"}
            content={selectedType?.content || ""}
            signatures={selectedType?.signatures || []}
            tokens={tokens}
          />
        </div>
      </div>
    </div>
  )
}
