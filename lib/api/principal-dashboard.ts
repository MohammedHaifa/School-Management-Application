import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'

export type PrincipalAlert = {
  id: string
  severity: 'high' | 'medium' | 'low'
  title: string
  href: string
  action: string
}

export type PrincipalHomeResponse = {
  school: { id: string; schoolName: string | null }
  academicYear: {
    id: string
    name: string
    startDate: string
    endDate: string
  } | null
  feeHistory?: Array<{ name: string; value: number }> | null
  comparisons?: Record<'students' | 'staff' | 'studentAttendance' | 'staffAttendance' | 'fees' | 'leave', {
    value: number | null
    unit: '%' | 'pp' | ''
    label: string
    description: string
    positiveIsGood?: boolean
  }>
  generatedAt: string
  kpis: {
    studentsActive: number
    staffActive: number
    leavePending: number
    feesMonth: {
      amountCollected: number
      paymentCount: number
      monthStart: string
    }
    staffAttendanceToday: {
      present: number
      absent: number
      onLeave: number
      pending: number
      recorded: number
      percentage: number | null
      activeStaff: number
    }
    studentAttendanceToday: {
      present: number
      absent: number
      other: number
      marked: number
      sessions: number
      percentage: number | null
    }
  }
  alerts: PrincipalAlert[]
  myClasses: {
    hasAssignments: boolean
    sections: Array<{
      sectionId: string
      sectionName: string
      gradeName: string | null
      studentCount: number
      isClassTeacher: boolean
      subjectCount: number
    }>
    academicYear: { id: string; name: string } | null
  }
  quickLinks: Array<{ title: string; href: string; permission: string }>
}

export const principalDashboardApi = {
  getHome: async (): Promise<PrincipalHomeResponse> => {
    const res = await apiClient.get<ApiResponse<PrincipalHomeResponse>>(
      '/principal-dashboard/me',
    )
    return res.data
  },
}
