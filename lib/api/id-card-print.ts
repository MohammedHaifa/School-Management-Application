import { apiClient } from "./client"
import type { ApiResponse } from "./types"

export interface IdCardPrintStudent {
  enrollmentId: string
  fullName: string
  classSection: string
  rollNumber: string
  admissionNumber: string
  sectionName: string
  hasPhoto: boolean
}

export interface IdCardPhotoIssue {
  name: string
  classSection: string
  rollNumber: string
  reason?: string
}

export interface IdCardPrintRoster {
  scope: "grade" | "section" | "student" | "selected"
  courseId: string
  gradeId: string
  gradeName: string
  sectionId: string
  sectionName: string
  fileName: string
  students: IdCardPrintStudent[]
  missing: IdCardPhotoIssue[]
}

export interface IdCardPrintDownload {
  pdfBase64: string
  fileName: string
  missing: IdCardPhotoIssue[]
  failed: IdCardPhotoIssue[]
}

export interface IdCardPrintQuery {
  gradeId?: string
  sectionId?: string
  enrollmentId?: string
  enrollmentIds?: string[]
}

function queryParams(query: IdCardPrintQuery): Record<string, string> {
  const params: Record<string, string> = {}
  if (query.gradeId) params.gradeId = query.gradeId
  if (query.sectionId) params.sectionId = query.sectionId
  if (query.enrollmentId) params.enrollmentId = query.enrollmentId
  return params
}

function savePdf(base64: string, fileName: string) {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  const blob = new Blob([bytes], { type: "application/pdf" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export const idCardPrintApi = {
  async roster(query: IdCardPrintQuery) {
    const response = await apiClient.get<ApiResponse<IdCardPrintRoster>>("/print/id-cards/roster", queryParams(query))
    return response.data
  },
  async download(query: IdCardPrintQuery) {
    const enrollmentIds = (query.enrollmentIds || []).map((id) => id.trim()).filter(Boolean)
    const response = enrollmentIds.length
      ? await apiClient.post<ApiResponse<IdCardPrintDownload>>("/print/id-cards", {
          gradeId: query.gradeId || "",
          ...(query.sectionId ? { sectionId: query.sectionId } : {}),
          enrollmentIds,
        })
      : await apiClient.get<ApiResponse<IdCardPrintDownload>>("/print/id-cards", queryParams(query))
    savePdf(response.data.pdfBase64, response.data.fileName)
    return response.data
  },
}
