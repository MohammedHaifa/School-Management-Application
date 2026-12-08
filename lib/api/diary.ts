import { apiClient } from "./client"
import type { ApiResponse } from "./types"

export type DiaryEntryType = "homework" | "classwork" | "remark" | "general"
export type DiaryEntryStatus = "draft" | "published"

export interface DiaryAckStats {
  seen: number
  done: number
  roster: number
}

export interface DiaryMyAck {
  seen: boolean
  done: boolean
  seenAt: string | null
  doneAt: string | null
}

export interface DiarySyllabusUnitLink {
  id: string
  title: string | null
}

export interface DiarySyllabusTopicLink {
  id: string
  title: string | null
  unitId?: string | null
  unitTitle?: string | null
}

export interface DiaryEntry {
  id: string
  tenantId: string
  academicYearId: string
  sectionId: string
  subjectId: string | null
  entryDate: string
  type: DiaryEntryType
  title: string
  body: string | null
  status: DiaryEntryStatus
  publishedAt: string | null
  createdById?: string | null
  updatedById?: string | null
  createdAt: string
  updatedAt: string
  academicYear?: { id: string; name: string; startDate?: string | null; endDate?: string | null } | null
  section?: {
    id: string
    sectionName: string
    grade?: { id: string; gradeName: string; courseId?: string } | null
  } | null
  subject?: { id: string; subjectName: string } | null
  unitIds?: string[]
  topicIds?: string[]
  units?: DiarySyllabusUnitLink[]
  topics?: DiarySyllabusTopicLink[]
  ackStats?: DiaryAckStats | null
  myAck?: DiaryMyAck | null
}

export interface CreateDiaryEntryRequest {
  academicYearId: string
  sectionId: string
  subjectId?: string | null
  entryDate: string
  type: DiaryEntryType
  title: string
  body?: string | null
  status?: DiaryEntryStatus
  unitIds?: string[]
  topicIds?: string[]
}

export interface ParentDiaryChild {
  enrollmentId: string
  studentId: string
  studentName: string
  sectionId: string
  sectionName: string | null
  gradeName: string | null
  academicYearId: string
  academicYearName: string | null
  entries: DiaryEntry[]
}

export const diaryApi = {
  listEntries: (filters?: Record<string, string>) => {
    const params = filters ? new URLSearchParams(filters).toString() : ""
    return apiClient.get<ApiResponse<{ rows: DiaryEntry[] }>>(
      `/diary/entries${params ? `?${params}` : ""}`
    )
  },

  getEntry: (id: string) =>
    apiClient.get<ApiResponse<DiaryEntry>>(`/diary/entries/${id}`),

  createEntry: (data: CreateDiaryEntryRequest) =>
    apiClient.post<ApiResponse<DiaryEntry>>("/diary/entries", data),

  updateEntry: (id: string, data: Partial<CreateDiaryEntryRequest>) =>
    apiClient.patch<ApiResponse<DiaryEntry>>(`/diary/entries/${id}`, data),

  deleteEntry: (id: string) =>
    apiClient.delete<ApiResponse<null>>(`/diary/entries/${id}`),

  getParentDiary: (filters?: Record<string, string>) => {
    const params = filters ? new URLSearchParams(filters).toString() : ""
    return apiClient.get<ApiResponse<ParentDiaryChild[]>>(
      `/parent/diary${params ? `?${params}` : ""}`
    )
  },

  parentAcknowledge: (entryId: string, data: { seen?: boolean; done?: boolean }) =>
    apiClient.post<ApiResponse<DiaryMyAck & { entryId: string; enrollmentId: string }>>(
      `/parent/diary/entries/${entryId}/ack`,
      data
    ),
}
