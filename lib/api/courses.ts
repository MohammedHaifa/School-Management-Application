import { apiClient } from "./client"
import type { ApiResponse } from "./types"

export interface CourseSectionSummary {
  id: string
  tenantId?: string
  gradeId: string
  sectionName: string
  roomId?: string | null
  sectionInChargeId?: string | null
  createdAt?: string
  updatedAt?: string
  room?: {
    id: string
    roomNumber: string
    roomName?: string | null
  } | null
  sectionInCharge?: {
    id: string
    fullName: string
    employeeCode?: string | null
  } | null
}

export interface CourseGradeNested {
  id: string
  tenantId?: string
  courseId: string
  gradeName: string
  createdAt?: string
  updatedAt?: string
  sections: CourseSectionSummary[]
}

export interface CourseCurriculumLink {
  id: string
  name: string
  status: string
  board: string | null
}

export interface PublishedCurriculum {
  id: string
  name: string
  description?: string | null
  board: string | null
}

export interface Course {
  id: string
  courseName: string
  description?: string | null
  platformSyllabusId?: string | null
  platformSyllabus?: CourseCurriculumLink | null
  /** Legacy list badge field (may be empty); prefer gradeCount */
  grades?: string[] | CourseGradeNested[]
  gradeCount?: number
  sectionCount?: number
  createdAt: string
  updatedAt: string
}

/** Nested course detail (grades → sections) */
export interface CourseDetail extends Course {
  grades: CourseGradeNested[]
  gradeCount: number
  sectionCount: number
}

export interface CourseListData {
  rows: Course[]
  columns: { field: string; headerName: string }[]
}

export interface CreateCourseRequest {
  courseName: string
  description?: string
  platformSyllabusId?: string | null
  /** @deprecated use courseName */
  name?: string
}

export interface UpdateCourseRequest {
  courseName?: string
  description?: string
  platformSyllabusId?: string | null
  /** @deprecated use courseName */
  name?: string
}

export const coursesApi = {
  getPublishedCurricula: () =>
    apiClient.get<ApiResponse<{ rows: PublishedCurriculum[] }>>("/courses/published-curricula"),

  getAll: () => apiClient.get<ApiResponse<CourseListData>>("/courses"),

  getById: (id: string) => apiClient.get<ApiResponse<CourseDetail>>(`/courses/${id}`),

  create: (data: CreateCourseRequest) => apiClient.post<ApiResponse<Course>>("/courses", data),

  update: (id: string, data: UpdateCourseRequest) =>
    apiClient.put<ApiResponse<CourseDetail | null>>(`/courses/${id}`, data),

  delete: (id: string) => apiClient.delete<ApiResponse<void>>(`/courses/${id}`),
}
