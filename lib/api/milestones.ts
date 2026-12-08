import { apiClient } from "./client"
import type { ApiResponse } from "./types"

export interface AcademicWeek {
  weekNumber: number
  startDate: string
  endDate: string
}

export interface MilestoneUnitLink {
  id: string
  title: string | null
}

export interface MilestoneTopicLink {
  id: string
  title: string | null
  unitId: string | null
  unitTitle: string | null
}

export interface SubjectMilestone {
  id: string
  tenantId: string
  academicYearId: string
  sectionId: string
  subjectId: string
  weekNumber: number
  title: string
  notes: string | null
  unitIds: string[]
  topicIds: string[]
  units: MilestoneUnitLink[]
  topics: MilestoneTopicLink[]
  section?: {
    id: string
    sectionName: string
    grade?: { id: string; gradeName: string; courseId?: string } | null
  } | null
  subject?: { id: string; subjectName: string } | null
  academicYear?: { id: string; name: string } | null
  createdAt: string
  updatedAt: string
}

export interface SyllabusOptions {
  planId: string | null
  planStatus: string | null
  units: { id: string; title: string; sortOrder: number }[]
  topics: {
    id: string
    title: string
    unitId: string
    unitTitle: string
    sortOrder: number
    status?: string
  }[]
}

export type WeekMatchStatus = "on_track" | "gap" | "diary_only" | "empty"

export interface ProgressWeekRow {
  weekNumber: number
  startDate: string
  endDate: string
  milestone: SubjectMilestone | null
  diaryLogs: {
    id: string
    type: string
    title: string
    entryDate: string
    units?: { id: string; title: string | null }[]
    topics?: { id: string; title: string | null; unitTitle?: string | null }[]
  }[]
  diaryCount: number
  matchStatus: WeekMatchStatus
}

export interface ProgressPayload {
  academicYearId: string
  sectionId: string
  subjectId: string
  weeks: ProgressWeekRow[]
  summary: {
    totalWeeks: number
    onTrack: number
    gap: number
    diaryOnly: number
    empty: number
    syllabusCoverage: {
      done: number
      total: number
      percent: number | null
      planId: string | null
      planStatus?: string
    }
  }
}

export interface UpsertMilestoneRequest {
  academicYearId: string
  sectionId: string
  subjectId: string
  weekNumber: number
  title: string
  notes?: string | null
  unitIds?: string[]
  topicIds?: string[]
}

export interface ParentThisWeekSubject {
  subjectId: string
  subjectName: string | null
  milestone: SubjectMilestone | null
  diaryLogs: { id: string; type: string; title: string; entryDate: string }[]
}

export interface ParentThisWeekChild {
  enrollmentId: string
  studentId: string
  studentName: string
  sectionId: string
  sectionName: string | null
  gradeName: string | null
  academicYearId: string
  weekNumber: number
  weekStart: string
  weekEnd: string
  subjects: ParentThisWeekSubject[]
}

export const milestonesApi = {
  listWeeks: (academicYearId: string) =>
    apiClient.get<ApiResponse<{ weeks: AcademicWeek[]; currentWeekNumber: number }>>(
      `/milestones/weeks?academicYearId=${encodeURIComponent(academicYearId)}`
    ),

  syllabusOptions: (params: {
    academicYearId: string
    sectionId: string
    subjectId: string
  }) => {
    const q = new URLSearchParams(params).toString()
    return apiClient.get<ApiResponse<SyllabusOptions>>(`/milestones/syllabus-options?${q}`)
  },

  list: (filters?: Record<string, string>) => {
    const params = filters ? new URLSearchParams(filters).toString() : ""
    return apiClient.get<ApiResponse<{ rows: SubjectMilestone[] }>>(
      `/milestones${params ? `?${params}` : ""}`
    )
  },

  upsert: (data: UpsertMilestoneRequest) =>
    apiClient.post<ApiResponse<SubjectMilestone>>("/milestones", data),

  update: (id: string, data: Partial<UpsertMilestoneRequest>) =>
    apiClient.patch<ApiResponse<SubjectMilestone>>(`/milestones/${id}`, data),

  delete: (id: string) =>
    apiClient.delete<ApiResponse<null>>(`/milestones/${id}`),

  progress: (params: {
    academicYearId: string
    sectionId: string
    subjectId: string
  }) => {
    const q = new URLSearchParams(params).toString()
    return apiClient.get<ApiResponse<ProgressPayload>>(`/milestones/progress?${q}`)
  },

  parentThisWeek: (enrollmentId?: string) => {
    const q = enrollmentId ? `?enrollmentId=${encodeURIComponent(enrollmentId)}` : ""
    return apiClient.get<ApiResponse<ParentThisWeekChild[]>>(
      `/parent/milestones/this-week${q}`
    )
  },
}
