import { apiClient } from "./client"
import type { ApiResponse } from "./types"

export interface ParentStudent {
  id: string
  firstName: string
  lastName: string
  admissionNumber?: string
  /** Used for course / grade / section filters on the parents admin page */
  courseId?: string | null
  gradeId?: string | null
  sectionId?: string | null
  gradeName?: string
  sectionName?: string
  isPrimary: boolean
  /** Current/active enrollment for Student Dashboard USP */
  enrollmentId?: string | null
  academicYearLabel?: string | null
}

export interface Parent {
  id: string
  tenantId: string
  userId?: string
  fullName: string
  phone?: string
  email?: string
  relation: string
  aadhaarNumber?: string
  occupation?: string
  isRegistered: boolean
  /** When the current registration link expires. Absent once the parent has registered. */
  registrationTokenExp?: string | null
  status: string
  students: ParentStudent[]
  createdAt: string
  updatedAt: string
}

export interface InviteSmsDelivery {
  status?: string
  reason?: string
  dryRun?: boolean
}

export interface SendInviteResponse {
  parentId: string
  parentName: string
  phone?: string
  email?: string
  token: string
  tokenExpiresAt: string
  inviteLink: string
  sms?: InviteSmsDelivery
}

export interface ParentInviteFailure {
  parentId: string
  parentName: string
  reason: string
  phone?: string
  email?: string
  /** Present when a resend kept the existing link but SMS did not go out. */
  inviteLink?: string
}

export interface ParentInviteLink {
  parentId: string
  parentName: string
  phone?: string
  email?: string
  inviteLink: string
  status?: string
}

export interface ParentInviteSkip {
  parentId: string
  parentName: string
  reason: "registered" | "live_link"
}

export interface SendParentInvitesResponse {
  sent: number
  dryRun: boolean
  failed: ParentInviteFailure[]
  links: ParentInviteLink[]
  skipped?: ParentInviteSkip[]
  skippedLive: number
  skippedRegistered: number
}

export interface InviteTokenData {
  fullName: string
  phone: string
  email: string
  relation: string
  missingFields: string[]
}

export interface RegisterParentRequest {
  token: string
  password: string
  email?: string
  phone?: string
}

export interface RegisterParentResponse {
  message: string
  email: string
  parent: Parent
}

export interface ParentTransportLive {
  enrollmentId: string
  vehicleId: string | null
  status: "in_progress" | "none"
  signal: "live" | "lost" | "none"
  latitude: number | null
  longitude: number | null
  lastPingAt: string | null
  encodedPolyline: string | null
  updatedAt: string
}

export const parentsApi = {
  // Parent: Get own profile with children
  getMyProfile: () => apiClient.get<ApiResponse<Parent>>("/parent/me"),

  // Parent: Get children attendance for a month
  getMyChildrenAttendance: (month: number, year: number) =>
    apiClient.get<ApiResponse<any[]>>(`/parent/attendance?month=${month}&year=${year}`),

  // Parent: Get children exam results
  getMyChildrenResults: (examId?: string) =>
    apiClient.get<ApiResponse<any[]>>(`/parent/results${examId ? `?examId=${examId}` : ""}`),

  // Parent: Get children store orders
  getMyChildrenStoreOrders: () => apiClient.get<ApiResponse<any[]>>("/parent/store/orders"),

  // Parent: Get children leave requests
  getMyChildrenLeave: () => apiClient.get<ApiResponse<any[]>>("/parent/leave"),

  // Parent: Student leave categories only (never staff/employee types)
  getStudentLeaveCategories: () =>
    apiClient.get<ApiResponse<any[]>>("/parent/leave/categories"),

  // Parent: Submit leave for child
  submitLeaveForChild: (data: {
    studentId: string
    leaveCategoryId: string
    startDate: string
    endDate: string
    startFraction?: string
    endFraction?: string
    reason: string
  }) => apiClient.post<ApiResponse<any>>("/parent/leave", data),

  // Parent: Get children fee details
  getMyChildrenFees: () => apiClient.get<ApiResponse<any[]>>("/parent/fees"),

  // Parent: Class timetable for linked children (read-only)
  getMyChildrenTimetable: () =>
    apiClient.get<ApiResponse<any[]>>("/parent/timetable"),

  getMyChildrenTransport: () =>
    apiClient.get<ApiResponse<any[]>>("/parent/transport"),

  getMyChildTransportLive: (enrollmentId: string) =>
    apiClient.get<ApiResponse<ParentTransportLive>>(`/parent/transport/live?enrollmentId=${enrollmentId}`),

  // Admin: List all parents
  getAll: () => apiClient.get<ApiResponse<Parent[]>>("/parents"),

  // Admin: Get single parent
  getById: (id: string) => apiClient.get<ApiResponse<Parent>>(`/parents/${id}`),

  // Admin: Send invite to parent
  sendInvite: (parentId: string) =>
    apiClient.post<ApiResponse<SendInviteResponse>>(`/parents/${parentId}/invite`),

  // Admin: Send invites to many parents in the current filter
  sendInvites: (body: { parentIds: string[]; mode?: "invite" | "retry" }) =>
    apiClient.post<ApiResponse<SendParentInvitesResponse>>("/parents/invites", body),

  // Public: Validate invite token
  validateToken: (token: string) =>
    apiClient.get<ApiResponse<InviteTokenData>>(`/parents/invite/${token}`),

  // Public: Complete registration
  register: (data: RegisterParentRequest) =>
    apiClient.post<ApiResponse<RegisterParentResponse>>("/parents/register", data),
}