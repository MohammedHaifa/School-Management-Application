import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'

export type TeacherHomeSubject = {
  assignmentId: string
  sectionSubjectId: string
  subjectId: string
  subjectName: string
  role: string
  isElective: boolean
}

export type TeacherHomeSection = {
  sectionId: string
  sectionName: string
  gradeId: string
  gradeName: string | null
  isClassTeacher: boolean
  subjects: TeacherHomeSubject[]
  studentCount: number
}

export type TeacherHomePeriod = {
  entryId: string
  periodId: string
  periodName: string | null
  startTime: number | null
  endTime: number | null
  startLabel: string | null
  endLabel: string | null
  room: string | null
  sectionId: string | null
  sectionName: string | null
  gradeName: string | null
  subjectId: string | null
  subjectName: string | null
}

export type TeacherMyAttendance = {
  periodLabel: string
  periodDays: number
  from: string
  to: string
  presentDays: number
  absentDays: number
  leaveDays: number
  pendingDays: number
  recordedDays: number
  countableDays: number
  totalMinutes: number
  /** Present / (present + absent + pending); leave excluded. null if no countable days. */
  percentage: number | null
  todayStatus: string | null
  todayCheckIn: string | null
  todayCheckOut: string | null
}

export type TeacherHomeResponse = {
  teacher: {
    id: string
    fullName: string
    employeeCode: string | null
    status: string
  } | null
  hasTeachingAssignments: boolean
  academicYear: { id: string; name: string } | null
  myAttendance: TeacherMyAttendance
  sections: TeacherHomeSection[]
  today: {
    dayOfWeek: string
    periods: TeacherHomePeriod[]
    nextPeriod: TeacherHomePeriod | null
    remainingCount: number
  }
}

export const teacherDashboardApi = {
  getMyHome: async (): Promise<TeacherHomeResponse> => {
    const res = await apiClient.get<ApiResponse<TeacherHomeResponse>>(
      '/teacher-dashboard/me',
    )
    return res.data
  },
}
