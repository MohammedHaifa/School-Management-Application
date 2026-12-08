import { apiClient } from "./client"
import type { ApiResponse } from "./types"

export interface StaffAttendanceSession {
  id: string
  checkInTime: string
  checkOutTime: string | null
  checkInOnCampus: boolean | null
  checkInDistanceMeters: number | null
  durationMinutes: number | null
}

export interface StaffAttendanceDay {
  id: string
  teacherId: string
  date: string
  checkInTime: string | null
  checkOutTime: string | null
  status: string
  totalMinutes: number
  sessionCount: number
  remarks: string | null
  sessions: StaffAttendanceSession[]
}

export interface StaffAttendanceEmployeeDetail {
  employee: {
    id: string
    fullName: string
    employeeCode: string | null
    employeeType: string
    phone: string | null
    email: string | null
  }
  month: number
  year: number
  records: StaffAttendanceDay[]
  stats: {
    total: number
    present: number
    checkedIn: number
    checkedOut: number
    absent: number
    onLeave: number
    pending: number
    late: number
    totalMinutes: number
    attendancePercent: number
    previousMonthPercent: number | null
    averageMinutes: number
    longestPresentStreak: number
    onCampusSessions: number
    offCampusSessions: number
    weekdayHours: { day: number; minutes: number; days: number }[]
  }
}

export const staffAttendanceApi = {
  getEmployeeDetail: (teacherId: string, month: number, year: number) =>
    apiClient.get<ApiResponse<StaffAttendanceEmployeeDetail>>(
      `/staff-attendance/employee/${teacherId}?month=${month}&year=${year}`,
    ),
}
