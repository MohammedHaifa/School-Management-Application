import { config } from "@/lib/config"
import { ApiError, apiClient } from "./client"

export interface ResultImportSummary {
  rows: number
  ready: number
  skipped: number
  unchanged: number
  updates: number
  students: number
  subjects: number
  creating: boolean
  schedulesToCreate: number
  papersToCreate: number
  targetsToAdd: number
}

export interface ResultImportSection {
  grade: string
  section: string
  sectionId: string
  ready: number
  skipped: number
  papersToCreate: number
  sectionSubjectCount: number
  subjectsInFile: number
  marksAfterConfirm: number
}

export interface ResultImportSample {
  row: number
  studentName: string
  grade: string
  section: string
  roll: string
  subject: string
  marks: number | null
  absent: boolean
  max: number
  pass: number
  action: "insert" | "replace"
}

export interface ResultImportResult {
  summary: ResultImportSummary
  exam: {
    name: string
    examType: string
    startDate: string
    endDate: string
    status: string
    creating: boolean
    reusing: boolean
  } | null
  sections: ResultImportSection[]
  skipped: Array<{ row: number; message: string }>
  unchanged: Array<{ row: number; message: string }>
  sample: ResultImportSample[]
  examId: string | null
  createdExam: boolean
}

export async function importExamResults(
  file: File,
  academicYearId: string,
  exam: { examName: string; examType: string; examDate: string },
  preview = false,
): Promise<ResultImportResult> {
  const formData = new FormData()
  formData.append("file", file)
  formData.append("academicYearId", academicYearId)
  formData.append("examName", exam.examName)
  formData.append("examType", exam.examType)
  formData.append("examDate", exam.examDate)
  const headers: Record<string, string> = {}
  const token = apiClient.getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(
    `${config.apiBaseUrl}/exams/import${preview ? "?preview=true" : ""}`,
    { method: "POST", headers, body: formData, credentials: "include" },
  )
  const body = await response.json()
  if (!response.ok || body.status === "fail") {
    throw new ApiError(response.status, body.message || "Import failed", body.data)
  }
  return body.data as ResultImportResult
}
