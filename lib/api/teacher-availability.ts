import { apiClient } from "./client"
import type { ApiResponse } from "./types"

export interface TeacherAvailabilitySlot {
  id: string
  tenantId: string
  teacherId: string
  dayOfWeek: "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday"
  startTime: number
  endTime: number
  isAvailable: boolean
  createdAt: string
  updatedAt: string
  teacher?: {
    id: string
    fullName: string
    employeeCode?: string
  }
}

export interface AvailabilitySlotInput {
  dayOfWeek: string
  startTime: number
  endTime: number
  isAvailable: boolean
}

export interface UpsertAvailabilityRequest {
  teacherId: string
  slots: AvailabilitySlotInput[]
}

export interface ApplyAvailabilityToManyRequest {
  teacherIds: string[]
  slots: AvailabilitySlotInput[]
  /** replace = overwrite; skipExisting = leave teachers who already have slots */
  mode?: "replace" | "skipExisting"
}

export interface ApplyAvailabilityToManyResult {
  applied: Array<{ teacherId: string; fullName: string }>
  skipped: Array<{ teacherId: string; fullName: string }>
  appliedCount: number
  skippedCount: number
  mode: string
  slotCount: number
}

export const teacherAvailabilityApi = {
  getAll: (filters?: Record<string, string>) => {
    const params = filters ? new URLSearchParams(filters).toString() : ""
    return apiClient.get<ApiResponse<TeacherAvailabilitySlot[]>>(
      `/teacher-availability${params ? `?${params}` : ""}`,
    )
  },

  getByTeacher: (teacherId: string) =>
    apiClient.get<ApiResponse<TeacherAvailabilitySlot[]>>(`/teacher-availability/teacher/${teacherId}`),

  upsertBulk: (data: UpsertAvailabilityRequest) =>
    apiClient.post<ApiResponse<TeacherAvailabilitySlot[]>>("/teacher-availability", data),

  applyToMany: (data: ApplyAvailabilityToManyRequest) =>
    apiClient.post<ApiResponse<ApplyAvailabilityToManyResult>>("/teacher-availability/bulk", data),

  delete: (id: string) => apiClient.delete<ApiResponse<null>>(`/teacher-availability/${id}`),
}
