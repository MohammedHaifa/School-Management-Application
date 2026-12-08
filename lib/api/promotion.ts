import { apiClient } from "./client"
import type { ApiResponse } from "./types"

export type PromotionAction = "promote" | "repeat" | "graduate" | "left"

export interface PromotionGrade {
  id: string
  courseId: string
  gradeName: string
  sortOrder: number
  nextGradeId: string | null
  courseName: string | null
  nextGradeName: string | null
}

export interface PromotionPreviewStudent {
  enrollmentId: string
  studentId: string
  studentName: string
  admissionNumber: string | null
  rollNumber: string | null
  gradeId: string
  gradeName: string | null
  sectionId: string
  sectionName: string | null
  suggestedAction: PromotionAction
  targetGradeId: string | null
  targetSectionId: string | null
}

export interface PromotionPreview {
  pathway: PromotionGrade[]
  students: PromotionPreviewStudent[]
}

export interface PromotionDecision {
  enrollmentId: string
  action: PromotionAction
  targetGradeId?: string | null
  targetSectionId?: string | null
}

export interface PromotionApplyResult {
  promoted: number
  repeated: number
  graduated: number
  left: number
  skipped: number
}

export const promotionApi = {
  getPathway: () =>
    apiClient.get<ApiResponse<{ rows: PromotionGrade[] }>>("/students/promote/pathway"),

  savePathway: (items: Array<{ gradeId: string; sortOrder: number; nextGradeId: string | null }>) =>
    apiClient.put<ApiResponse<{ rows: PromotionGrade[] }>>("/students/promote/pathway", { items }),

  preview: (sourceYearId: string) =>
    apiClient.get<ApiResponse<PromotionPreview>>("/students/promote/preview", {
      sourceYearId,
    }),

  apply: (data: {
    sourceYearId: string
    targetYearId: string
    decisions: PromotionDecision[]
  }) => apiClient.post<ApiResponse<PromotionApplyResult>>("/students/promote/apply", data),
}
