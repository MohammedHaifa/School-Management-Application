import { apiClient } from "./client"
import type { ApiResponse } from "./types"

export type SyllabusPlanStatus = "draft" | "published"
export type SyllabusTopicStatus = "planned" | "in_progress" | "done"
export type SyllabusTitleTagKind = "unit" | "topic"

export interface SyllabusTopic {
  id: string
  tenantId: string
  unitId: string
  title: string
  sortOrder: number
  status: SyllabusTopicStatus
  completedAt: string | null
  completedById: string | null
  createdAt: string
  updatedAt: string
}

export interface SyllabusUnit {
  id: string
  tenantId: string
  planId: string
  title: string
  sortOrder: number
  plannedHours: number | null
  notes: string | null
  createdAt: string
  updatedAt: string
  topics: SyllabusTopic[]
}

export interface SyllabusPlan {
  id: string
  tenantId: string
  academicYearId: string
  sectionSubjectId: string
  title: string | null
  status: SyllabusPlanStatus
  createdById?: string | null
  updatedById?: string | null
  createdAt: string
  updatedAt: string
  academicYear?: { id: string; name: string; status?: string } | null
  sectionSubject?: {
    id: string
    sectionId: string
    subjectId: string
    section?: {
      id: string
      sectionName: string
      grade?: { id: string; gradeName: string; courseId?: string } | null
    } | null
    subject?: { id: string; subjectName: string } | null
  } | null
  totalTopics: number
  doneTopics: number
  coveragePercent: number | null
  unitCount: number
  units?: SyllabusUnit[]
}

export interface SyllabusTitleTag {
  id: string
  subjectId: string
  kind: SyllabusTitleTagKind
  label: string
  useCount: number
}

export interface CreateSyllabusPlanRequest {
  academicYearId: string
  sectionSubjectId: string
  title?: string
  copyFromPlanId?: string
}

export interface ParentSyllabusSubject {
  sectionSubjectId: string
  subjectId: string
  subjectName: string | null
  plan: SyllabusPlan | null
}

export interface ParentSyllabusChild {
  enrollmentId: string
  studentId: string
  studentName: string
  sectionId: string
  sectionName: string | null
  gradeName: string | null
  academicYearId: string
  academicYearName: string | null
  subjects: ParentSyllabusSubject[]
}

export const syllabusApi = {
  listPlans: (filters?: Record<string, string>) => {
    const params = filters ? new URLSearchParams(filters).toString() : ""
    return apiClient.get<ApiResponse<{ rows: SyllabusPlan[] }>>(
      `/syllabus/plans${params ? `?${params}` : ""}`
    )
  },

  getPlan: (id: string) =>
    apiClient.get<ApiResponse<SyllabusPlan>>(`/syllabus/plans/${id}`),

  createPlan: (data: CreateSyllabusPlanRequest) =>
    apiClient.post<ApiResponse<SyllabusPlan>>("/syllabus/plans", data),

  updatePlan: (id: string, data: { title?: string | null; status?: SyllabusPlanStatus }) =>
    apiClient.patch<ApiResponse<SyllabusPlan>>(`/syllabus/plans/${id}`, data),

  deletePlan: (id: string) =>
    apiClient.delete<ApiResponse<null>>(`/syllabus/plans/${id}`),

  addUnit: (
    planId: string,
    data: { title: string; sortOrder?: number; plannedHours?: number | null; notes?: string | null }
  ) => apiClient.post<ApiResponse<SyllabusUnit>>(`/syllabus/plans/${planId}/units`, data),

  updateUnit: (
    unitId: string,
    data: Partial<{ title: string; sortOrder: number; plannedHours: number | null; notes: string | null }>
  ) => apiClient.patch<ApiResponse<SyllabusUnit>>(`/syllabus/units/${unitId}`, data),

  deleteUnit: (unitId: string) =>
    apiClient.delete<ApiResponse<null>>(`/syllabus/units/${unitId}`),

  addTopic: (unitId: string, data: { title: string; sortOrder?: number }) =>
    apiClient.post<ApiResponse<SyllabusTopic>>(`/syllabus/units/${unitId}/topics`, data),

  updateTopic: (
    topicId: string,
    data: Partial<{ title: string; sortOrder: number; status: SyllabusTopicStatus }>
  ) => apiClient.patch<ApiResponse<SyllabusTopic>>(`/syllabus/topics/${topicId}`, data),

  updateTopicStatus: (topicId: string, status: SyllabusTopicStatus) =>
    apiClient.patch<ApiResponse<SyllabusTopic>>(`/syllabus/topics/${topicId}/status`, { status }),

  deleteTopic: (topicId: string) =>
    apiClient.delete<ApiResponse<null>>(`/syllabus/topics/${topicId}`),

  listTitleTags: (kind: SyllabusTitleTagKind, subjectId: string, q?: string) => {
    const params = new URLSearchParams({ kind, subjectId })
    if (q) params.set("q", q)
    return apiClient.get<ApiResponse<{ rows: SyllabusTitleTag[] }>>(
      `/syllabus/title-tags?${params.toString()}`
    )
  },

  getParentSyllabus: (enrollmentId?: string) => {
    const params = enrollmentId ? `?enrollmentId=${encodeURIComponent(enrollmentId)}` : ""
    return apiClient.get<ApiResponse<ParentSyllabusChild[]>>(`/parent/syllabus${params}`)
  },
}
