import { apiClient, ApiError } from "./client"
import type { ApiResponse } from "./types"

export function unwrapList<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[]
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>
    if (Array.isArray(record.data)) return record.data as T[]
    if (record.data && typeof record.data === "object") {
      const inner = record.data as Record<string, unknown>
      if (Array.isArray(inner.rows)) return inner.rows as T[]
      if (Array.isArray(inner.data)) return inner.data as T[]
    }
    if (Array.isArray(record.rows)) return record.rows as T[]
  }
  return []
}

export type LibraryCopyStatus = "available" | "issued" | "lost" | "withdrawn" | "damaged"
export type LibraryIssueStatus = "issued" | "returned" | "lost"

export interface LibrarySettings {
  id: string
  tenantId: string
  defaultLoanDays: number
  maxOpenIssuesPerStudent: number
  maxOpenIssuesPerStaff: number
  maxRenewals: number
  renewalDays: number
  today: string
}

export interface LibraryCategory {
  id: string
  tenantId: string
  name: string
  description?: string | null
  _count?: { titles: number }
}

export interface LibraryTitle {
  id: string
  tenantId: string
  title: string
  author?: string | null
  publisher?: string | null
  year?: number | null
  isbn?: string | null
  language?: string | null
  callNumber?: string | null
  categoryId?: string | null
  notes?: string | null
  category?: { id: string; name: string } | null
  copies?: LibraryCopy[]
  _count?: { copies: number }
}

export interface LibraryCopyOpenIssue {
  id: string
  status: LibraryIssueStatus
  borrowerName: string
  dueAt: string | null
  borrowerStudentId?: string | null
  borrowerTeacherId?: string | null
}

export interface LibraryCopy {
  id: string
  tenantId: string
  titleId: string
  accessionNumber: string
  status: LibraryCopyStatus
  price?: string | null
  source?: string | null
  acquiredOn?: string | null
  notes?: string | null
  title?: Pick<LibraryTitle, "id" | "title" | "author" | "isbn"> & {
    category?: { id: string; name: string } | null
  }
  openIssue?: LibraryCopyOpenIssue | null
}

export interface LibraryImportResult {
  ok: boolean
  errors: Array<{ row: number; code: string; message: string; accessionNumber?: string | null }>
  created?: { titles: number; copies: number }
  previewCount?: number
}

function cleanParams(filters?: Record<string, string | undefined>) {
  if (!filters) return undefined
  const params = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value != null && value !== ""),
  ) as Record<string, string>
  return Object.keys(params).length ? params : undefined
}

export const librarySettingsApi = {
  get: () => apiClient.get<ApiResponse<LibrarySettings>>("/library/settings"),
  update: (data: Partial<LibrarySettings>) =>
    apiClient.put<ApiResponse<LibrarySettings>>("/library/settings", data),
}

export const libraryCategoriesApi = {
  list: () => apiClient.get<ApiResponse<LibraryCategory[]>>("/library/categories"),
  create: (data: { name: string; description?: string }) =>
    apiClient.post<ApiResponse<LibraryCategory>>("/library/categories", data),
  update: (id: string, data: { name?: string; description?: string }) =>
    apiClient.put<ApiResponse<LibraryCategory>>(`/library/categories/${id}`, data),
  delete: (id: string) => apiClient.delete<ApiResponse<void>>(`/library/categories/${id}`),
}

export const libraryTitlesApi = {
  list: (filters?: { q?: string; categoryId?: string }) =>
    apiClient.get<ApiResponse<LibraryTitle[]>>("/library/titles", cleanParams(filters)),
  getById: (id: string) => apiClient.get<ApiResponse<LibraryTitle>>(`/library/titles/${id}`),
  create: (data: Partial<LibraryTitle>) => apiClient.post<ApiResponse<LibraryTitle>>("/library/titles", data),
  update: (id: string, data: Partial<LibraryTitle>) =>
    apiClient.put<ApiResponse<LibraryTitle>>(`/library/titles/${id}`, data),
  delete: (id: string) => apiClient.delete<ApiResponse<void>>(`/library/titles/${id}`),
}

export const libraryCopiesApi = {
  list: (filters?: { accession?: string; status?: string; q?: string; titleId?: string }) =>
    apiClient.get<ApiResponse<LibraryCopy[]>>("/library/copies", cleanParams(filters)),
  listForTitle: (titleId: string) =>
    apiClient.get<ApiResponse<LibraryCopy[]>>(`/library/titles/${titleId}/copies`),
  getById: (id: string) => apiClient.get<ApiResponse<LibraryCopy>>(`/library/copies/${id}`),
  create: (data: {
    titleId: string
    accessionNumber: string
    price?: string
    source?: string
    acquiredOn?: string
    notes?: string
  }) => apiClient.post<ApiResponse<LibraryCopy>>("/library/copies", data),
  update: (id: string, data: Partial<LibraryCopy>) =>
    apiClient.put<ApiResponse<LibraryCopy>>(`/library/copies/${id}`, data),
  delete: (id: string) => apiClient.delete<ApiResponse<void>>(`/library/copies/${id}`),
}

export interface LibraryIssue {
  id: string
  tenantId: string
  copyId: string
  status: LibraryIssueStatus
  borrowerStudentId?: string | null
  enrollmentId?: string | null
  borrowerTeacherId?: string | null
  borrowerName: string
  admissionNumber?: string | null
  employeeCode?: string | null
  gradeName?: string | null
  sectionName?: string | null
  academicYearName?: string | null
  issuedAt: string
  issuedOn?: string | null
  dueAt: string | null
  returnedAt?: string | null
  renewCount: number
  copy?: {
    id: string
    accessionNumber: string
    title?: { id: string; title: string; author?: string | null }
  }
}

export interface LibraryBorrowerPanel {
  kind: "student" | "staff"
  studentId?: string
  teacherId?: string
  name: string
  admissionNumber?: string | null
  employeeCode?: string | null
  openIssues: LibraryIssue[]
  recentIssues: LibraryIssue[]
}

export const libraryIssuesApi = {
  list: (filters?: {
    status?: string
    studentId?: string
    teacherId?: string
    copyId?: string
    issuedOn?: string
    from?: string
    to?: string
    asOf?: string
  }) => apiClient.get<ApiResponse<LibraryIssue[]>>("/library/issues", cleanParams(filters)),
  getById: (id: string) => apiClient.get<ApiResponse<LibraryIssue>>(`/library/issues/${id}`),
  issue: (data: { copyId: string; enrollmentId?: string; teacherId?: string; dueAt?: string }) =>
    apiClient.post<ApiResponse<LibraryIssue>>("/library/issues", data),
  return: (id: string) => apiClient.post<ApiResponse<LibraryIssue>>(`/library/issues/${id}/return`),
  renew: (id: string) => apiClient.post<ApiResponse<LibraryIssue>>(`/library/issues/${id}/renew`),
  markLost: (id: string) => apiClient.post<ApiResponse<LibraryIssue>>(`/library/issues/${id}/lost`),
}

export const libraryReportsApi = {
  accession: () => apiClient.get<ApiResponse<Record<string, unknown>[]>>("/library/reports/accession"),
  issued: () => apiClient.get<ApiResponse<LibraryIssue[]>>("/library/reports/issued"),
  overdue: (asOf?: string) =>
    apiClient.get<ApiResponse<LibraryIssue[]>>("/library/reports/overdue", asOf ? { asOf } : undefined),
}

export const libraryBorrowersApi = {
  student: (studentId: string) =>
    apiClient.get<ApiResponse<LibraryBorrowerPanel>>(`/library/borrowers/students/${studentId}`),
  staff: (teacherId: string) =>
    apiClient.get<ApiResponse<LibraryBorrowerPanel>>(`/library/borrowers/staff/${teacherId}`),
}

export async function importLibraryAccessions(file: File, preview = false): Promise<LibraryImportResult> {
  const formData = new FormData()
  formData.append("file", file)
  const token = apiClient.getToken()
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  const baseUrl = (apiClient as unknown as { baseUrl: string }).baseUrl || "/api"
  const url = `${baseUrl}/library/import${preview ? "?preview=true" : ""}`
  const response = await fetch(url, {
    method: "POST",
    headers,
    body: formData,
    credentials: "include",
  })
  const body = await response.json()
  const result = (body.data || body) as LibraryImportResult
  if (!response.ok || body.status === "fail") {
    throw new ApiError(response.status, body.message || "Import failed", result)
  }
  return result
}
