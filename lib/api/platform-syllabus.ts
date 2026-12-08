import { apiClient } from "./client"
import type { ApiResponse } from "./types"

export type PlatformSyllabusStatus = "draft" | "published"

export interface PlatformSyllabusTopic {
  id: string
  unitId: string
  title: string
  sortOrder: number
}

export interface PlatformSyllabusUnit {
  id: string
  subjectId: string
  title: string
  sortOrder: number
  topics: PlatformSyllabusTopic[]
  topicCount: number
}

export interface PlatformSyllabusSubject {
  id: string
  gradeId: string
  name: string
  sortOrder: number
  unitCount: number
  topicCount: number
  units?: PlatformSyllabusUnit[]
  grade?: {
    id: string
    name: string
    syllabusId: string
    syllabus?: { id: string; name: string; status: PlatformSyllabusStatus }
  }
}

export interface PlatformSyllabusGrade {
  id: string
  syllabusId: string
  name: string
  sortOrder: number
  subjectCount: number
  topicCount: number
  subjects?: PlatformSyllabusSubject[]
  syllabus?: { id: string; name: string; status: PlatformSyllabusStatus }
}

export interface PlatformSyllabus {
  id: string
  name: string
  description: string | null
  status: PlatformSyllabusStatus
  createdAt: string
  updatedAt: string
  gradeCount: number
  subjectCount: number
  grades?: PlatformSyllabusGrade[]
}

export interface GradeImportResult {
  success: boolean
  summary: { totalRows: number; created: number; skipped: number; failed: number }
  errors: { row: number; error: string }[]
}

async function downloadBlob(url: string, fallbackName: string) {
  const res = await fetch(url, { credentials: "include" })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.message || "Download failed")
  }
  const blob = await res.blob()
  const match = res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)
  const name = match?.[1] || fallbackName
  const href = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = href
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(href)
}

export const platformSyllabusApi = {
  list: () =>
    apiClient.get<ApiResponse<{ rows: PlatformSyllabus[] }>>("/platform/syllabi"),

  get: (id: string) =>
    apiClient.get<ApiResponse<PlatformSyllabus>>(`/platform/syllabi/${id}`),

  create: (data: { name: string; description?: string; status?: PlatformSyllabusStatus }) =>
    apiClient.post<ApiResponse<PlatformSyllabus>>("/platform/syllabi", data),

  update: (id: string, data: Partial<{ name: string; description: string | null; status: PlatformSyllabusStatus }>) =>
    apiClient.patch<ApiResponse<PlatformSyllabus>>(`/platform/syllabi/${id}`, data),

  remove: (id: string) =>
    apiClient.delete<ApiResponse<null>>(`/platform/syllabi/${id}`),

  createGrade: (syllabusId: string, data: { name: string }) =>
    apiClient.post<ApiResponse<PlatformSyllabusGrade>>(`/platform/syllabi/${syllabusId}/grades`, data),

  getGrade: (gradeId: string) =>
    apiClient.get<ApiResponse<PlatformSyllabusGrade>>(`/platform/grades/${gradeId}`),

  updateGrade: (gradeId: string, data: { name?: string; sortOrder?: number }) =>
    apiClient.patch<ApiResponse<PlatformSyllabusGrade>>(`/platform/grades/${gradeId}`, data),

  removeGrade: (gradeId: string) =>
    apiClient.delete<ApiResponse<null>>(`/platform/grades/${gradeId}`),

  createSubject: (gradeId: string, data: { name: string }) =>
    apiClient.post<ApiResponse<PlatformSyllabusSubject>>(`/platform/grades/${gradeId}/subjects`, data),

  getSubject: (subjectId: string) =>
    apiClient.get<ApiResponse<PlatformSyllabusSubject>>(`/platform/subjects/${subjectId}`),

  updateSubject: (subjectId: string, data: { name?: string; sortOrder?: number }) =>
    apiClient.patch<ApiResponse<PlatformSyllabusSubject>>(`/platform/subjects/${subjectId}`, data),

  removeSubject: (subjectId: string) =>
    apiClient.delete<ApiResponse<null>>(`/platform/subjects/${subjectId}`),

  createUnit: (subjectId: string, data: { title: string }) =>
    apiClient.post<ApiResponse<PlatformSyllabusUnit>>(`/platform/subjects/${subjectId}/units`, data),

  updateUnit: (unitId: string, data: { title?: string; sortOrder?: number }) =>
    apiClient.patch<ApiResponse<PlatformSyllabusUnit>>(`/platform/units/${unitId}`, data),

  removeUnit: (unitId: string) =>
    apiClient.delete<ApiResponse<null>>(`/platform/units/${unitId}`),

  createTopic: (unitId: string, data: { title: string }) =>
    apiClient.post<ApiResponse<PlatformSyllabusTopic>>(`/platform/units/${unitId}/topics`, data),

  updateTopic: (topicId: string, data: { title?: string; sortOrder?: number }) =>
    apiClient.patch<ApiResponse<PlatformSyllabusTopic>>(`/platform/topics/${topicId}`, data),

  removeTopic: (topicId: string) =>
    apiClient.delete<ApiResponse<null>>(`/platform/topics/${topicId}`),

  downloadTemplate: () =>
    downloadBlob("/api/platform/syllabi/template", "grade-syllabus-template.xlsx"),

  exportGrade: (gradeId: string, gradeName?: string) =>
    downloadBlob(
      `/api/platform/grades/${gradeId}/export`,
      `${(gradeName || "grade").replace(/\s+/g, "-").toLowerCase()}.xlsx`
    ),

  syncTextbooks: (gradeId: string) =>
    apiClient.post<
      ApiResponse<{
        books: number
        subjectsCreated: number
        unitsCreated: number
        subjectsSkipped: number
        unitsSkipped: number
        board: string
        grade: number
      }>
    >(`/platform/grades/${gradeId}/sync-textbooks`),

  importGrade: async (gradeId: string, file: File): Promise<GradeImportResult> => {
    const form = new FormData()
    form.append("file", file)
    const res = await fetch(`/api/platform/grades/${gradeId}/import`, {
      method: "POST",
      credentials: "include",
      body: form,
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok && !body?.data) {
      throw new Error(body.message || "Import failed")
    }
    return (body.data || body) as GradeImportResult
  },
}
