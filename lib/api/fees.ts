import { apiClient } from "./client"
import type { ApiResponse } from "./types"

// ─── Fee Heads ───────────────────────────────────────────────────────────────

export interface FeeHead {
  id: string
  tenantId: string
  name: string
  description: string | null
  code?: string | null
  isOptional: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
  _count?: {
    sectionFeeHeads: number
    studentFeeHeads: number
    payments: number
  } | null
}

export interface CreateFeeHeadRequest {
  name: string
  description?: string
  isOptional?: boolean
  sortOrder?: number
}

// ─── Section Fees ────────────────────────────────────────────────────────────

export interface SectionFeeHead {
  id: string
  feeHeadId: string
  amount: number
  feeHead?: { id: string; name: string } | null
}

export interface SectionFee {
  id: string
  tenantId: string
  sectionId: string
  academicYearId: string
  termCount: number
  headsTotal?: number
  termFee?: number
  createdAt: string
  updatedAt: string
  section?: {
    id: string
    sectionName: string
    grade?: { id: string; gradeName: string } | null
  } | null
  academicYear?: { id: string; name: string } | null
  heads?: SectionFeeHead[] | null
  terms?: Array<{
    id: string
    name: string
    dueDate: string
    sortOrder: number
    paymentCount?: number
  }> | null
  _count?: { studentFees: number } | null
}

export interface SectionFeeTermInput {
  id?: string
  name: string
  dueDate: string
  sortOrder?: number
}

export interface CreateSectionFeeRequest {
  sectionId: string
  academicYearId: string
  termCount: number
  heads: Array<{ feeHeadId: string; amount: number }>
  terms?: SectionFeeTermInput[]
}

// ─── Fee Terms ───────────────────────────────────────────────────────────────

export interface FeeTerm {
  id: string
  tenantId: string
  sectionFeeId: string
  name: string
  dueDate: string
  sortOrder: number
  createdAt: string
  updatedAt: string
  sectionFee?: {
    id: string
    termCount: number
    section?: { id: string; sectionName: string } | null
    academicYear?: { id: string; name: string } | null
  } | null
  _count?: { payments: number } | null
}



// ─── Student Fees ────────────────────────────────────────────────────────────

export interface StudentFeeHead {
  id: string
  feeHeadId: string
  actualAmount: number
  negotiatedAmount: number
  feeHead?: { id: string; name: string } | null
}

export interface StudentFee {
  id: string
  tenantId: string
  enrollmentId: string
  isSectionDefault?: boolean
  totalActualFee: number
  totalNegotiatedFee: number
  totalPaid: number
  totalRefunded: number
  balance: number

  nextDueDate: string | null
  dueDate?: string | null
  overdue?: boolean
  collectionStatus?: "paid" | "due" | "overdue"
  overdueTerm?: { id: string; name: string; dueDate: string } | null
  allocationMethod: string
  discountType: string | null
  discountValue: number
  discountAmount?: number
  discountPercent?: number
  discountReason: string | null
  headWiseDiscounts: any | null
  createdAt: string
  updatedAt: string
  termShare?: number
  terms?: Array<{ id: string; name: string; dueDate: string; sortOrder: number; amount: number }>
  enrollment?: {
    id: string
    rollNumber: string
    academicYearId?: string | null
    academicYear?: { id: string; name: string } | null
    student?: { id: string; firstName: string; lastName: string; admissionNumber?: string | null } | null
    section?: {
      id: string
      sectionName: string
      grade?: { id: string; gradeName: string; courseId?: string | null } | null
    } | null
    schoolTransportOptedIn?: boolean
    hostelOptedIn?: boolean
  } | null
  heads?: StudentFeeHead[] | null
  payments?: Array<{
    id: string
    amountPaid: number
    paymentDate: string
    paymentMethod: string
    status: string
    remarks: string | null
    refundedAmount?: number
  }> | null
  _count?: { payments: number } | null
}

export interface CreateStudentFeeRequest {
  enrollmentId: string
  totalActualFee: number
  totalNegotiatedFee: number
  allocationMethod?: string
  discountType?: string
  discountValue?: number
  discountReason?: string
  headWiseDiscounts?: any
  heads: Array<{ feeHeadId: string; actualAmount: number; negotiatedAmount: number }>
}

export interface AssignSectionDefaultFeeRequest {
  sectionId: string
  academicYearId: string
  totalActualFee: number
  totalNegotiatedFee: number
  allocationMethod?: string
  discountType?: string
  discountValue?: number
  heads: Array<{ feeHeadId: string; actualAmount: number; negotiatedAmount: number }>
}

// ─── Payments ────────────────────────────────────────────────────────────────

export interface FeePayment {
  id: string
  tenantId: string
  studentFeeId: string
  termId: string | null
  feeHeadId: string | null
  amountPaid: number
  receiptNumber?: string | null
  refundedAmount?: number
  paymentMethod: string
  transactionId: string | null
  status: string
  paymentDate: string
  remarks: string | null
  collectedById: string | null
  createdAt: string
  updatedAt: string
  studentFee?: {
    id: string
    totalActualFee: number
    totalNegotiatedFee: number
    enrollment?: {
      id: string
      rollNumber: string
      student?: { id: string; firstName: string; lastName: string } | null
    } | null
  } | null
  term?: { id: string; name: string; dueDate: string; sortOrder: number } | null
  feeHead?: { id: string; name: string } | null
  collectedBy?: { id: string; fullName: string } | null
}

export interface CreatePaymentRequest {
  studentFeeId: string
  termId?: string
  feeHeadId?: string
  amountPaid: number
  paymentMethod: string
  transactionId?: string
  status?: string
  paymentDate: string
  remarks?: string
  collectedById?: string
}

// ─── Refunds ─────────────────────────────────────────────────────────────────

export interface FeeRefund {
  id: string
  tenantId: string
  paymentId: string
  amount: number
  reason: string
  refundDate: string
  processedById: string | null
  createdAt: string
  updatedAt: string
  payment?: {
    id: string
    amountPaid: number
    paymentMethod: string
    transactionId: string | null
    studentFee?: {
      id: string
      enrollment?: {
        id: string
        student?: { id: string; firstName: string; lastName: string } | null
      } | null
    } | null
  } | null
  processedBy?: { id: string; fullName: string } | null
}

export interface CreateRefundRequest {
  paymentId: string
  amount: number
  reason: string
  refundDate: string
  processedById?: string
}

// ─── Summary ─────────────────────────────────────────────────────────────────

export interface FeeSummary {
  totalCollected: number
  totalRefunded: number
  totalNegotiatedFee: number
  totalActualFee: number
  pendingPayments: number
  totalPayments: number
}

export interface FeeInsights {
  range: {
    preset: string
    from: string
    to: string
    academicYear?: { id: string; name: string } | null
  }
  kpis: {
    expected: number
    collected: number
    collectedLifetime: number
    outstanding: number
    overdueAmount: number
    concessions: number
    collectionRate: number
    refunded: number
    change: { collected: number }
  }
  openWork: {
    overdueCount: number
    overdueAmount: number
    dueCount: number
    paidCount: number
    defaultCount: number
    studentCount: number
    nextTerm: { name: string; dueDate: string } | null
    sectionsMissingFee: number
  }
  trend: { label: string; expected: number; collected: number }[]
  paymentMix: {
    method: string
    count: number
    amount: number
    gross: number
    refunded: number
    previous: number
    change: number
    percent: number
  }[]
  terms: { id: string; name: string; dueDate: string; expected: number; collected: number; percent: number }[]
  feeHeads: { id: string; name: string; expected: number }[]
  bySection: { id: string; name: string; students: number; outstanding: number }[]
  owing: {
    id: string
    enrollmentId: string
    name: string
    rollNumber: string | null
    section: string | null
    outstanding: number
    status?: string
    isSectionDefault?: boolean
  }[]
  recentPayments: {
    id: string
    date: string
    amount: number
    method: string
    term: string | null
    party: string
  }[]
}

// ─── API Client ──────────────────────────────────────────────────────────────

export const feesApi = {
  // Fee Heads
  getFeeHeads: (filters?: Record<string, string>) => {
    const params = filters ? new URLSearchParams(filters).toString() : ""
    return apiClient.get<ApiResponse<{ columns: any[]; rows: FeeHead[] }>>(`/fee-heads${params ? `?${params}` : ""}`)
  },
  getFeeHead: (id: string) => apiClient.get<ApiResponse<FeeHead>>(`/fee-heads/${id}`),
  createFeeHead: (data: CreateFeeHeadRequest) => apiClient.post<ApiResponse<FeeHead>>("/fee-heads", data),
  updateFeeHead: (id: string, data: Partial<CreateFeeHeadRequest>) => apiClient.put<ApiResponse<FeeHead>>(`/fee-heads/${id}`, data),
  deleteFeeHead: (id: string) => apiClient.delete<ApiResponse<null>>(`/fee-heads/${id}`),

  // Section Fees
  getSectionFees: (filters?: Record<string, string>) => {
    const params = filters ? new URLSearchParams(filters).toString() : ""
    return apiClient.get<ApiResponse<{ columns: any[]; rows: SectionFee[] }>>(`/section-fees${params ? `?${params}` : ""}`)
  },
  getSectionFee: (id: string) => apiClient.get<ApiResponse<SectionFee>>(`/section-fees/${id}`),
  createSectionFee: (data: CreateSectionFeeRequest) => apiClient.post<ApiResponse<SectionFee>>("/section-fees", data),
  updateSectionFee: (id: string, data: Partial<CreateSectionFeeRequest>) => apiClient.put<ApiResponse<SectionFee>>(`/section-fees/${id}`, data),
  deleteSectionFee: (id: string) => apiClient.delete<ApiResponse<null>>(`/section-fees/${id}`),
  assignSectionFee: (id: string) =>
    apiClient.post<ApiResponse<{ created: number; skipped: number; totalEnrollments: number }>>(`/section-fees/${id}/assign`),

  // Student Fees
  getStudentFees: (filters?: Record<string, string>) => {
    const params = filters ? new URLSearchParams(filters).toString() : ""
    return apiClient.get<ApiResponse<{ columns: any[]; rows: StudentFee[] }>>(`/student-fees${params ? `?${params}` : ""}`)
  },
  getStudentFee: (id: string) => apiClient.get<ApiResponse<StudentFee>>(`/student-fees/${id}`),
  createStudentFee: (data: CreateStudentFeeRequest) => apiClient.post<ApiResponse<StudentFee>>("/student-fees", data),
  updateStudentFee: (id: string, data: Partial<CreateStudentFeeRequest>) => apiClient.put<ApiResponse<StudentFee>>(`/student-fees/${id}`, data),
  deleteStudentFee: (id: string) => apiClient.delete<ApiResponse<null>>(`/student-fees/${id}`),
  assignSectionDefaultFee: (data: AssignSectionDefaultFeeRequest) =>
    apiClient.post<ApiResponse<{ created: number; skipped: number; totalEnrollments: number }>>(
      "/student-fees/assign-section",
      data,
    ),
  sendDueIntimation: (id: string) =>
    apiClient.post<ApiResponse<{ fired: boolean; message: string; studentName?: string }>>(
      `/student-fees/${id}/notify-due`,
    ),
  sendDueIntimations: (ids: string[]) =>
    apiClient.post<
      ApiResponse<{ sent: number; skipped: number; results: { id: string; fired: boolean; message?: string }[] }>
    >("/student-fees/notify-due", { ids }),

  // Payments
  getPayments: (filters?: Record<string, string>) => {
    const params = filters ? new URLSearchParams(filters).toString() : ""
    return apiClient.get<ApiResponse<{ columns: any[]; rows: FeePayment[] }>>(`/fee-payments${params ? `?${params}` : ""}`)
  },
  getPayment: (id: string) => apiClient.get<ApiResponse<FeePayment>>(`/fee-payments/${id}`),
  createPayment: (data: CreatePaymentRequest) => apiClient.post<ApiResponse<FeePayment>>("/fee-payments", data),
  updatePayment: (id: string, data: Partial<CreatePaymentRequest>) => apiClient.put<ApiResponse<FeePayment>>(`/fee-payments/${id}`, data),
  deletePayment: (id: string) => apiClient.delete<ApiResponse<null>>(`/fee-payments/${id}`),

  // Refunds
  getRefunds: (filters?: Record<string, string>) => {
    const params = filters ? new URLSearchParams(filters).toString() : ""
    return apiClient.get<ApiResponse<{ columns: any[]; rows: FeeRefund[] }>>(`/fee-refunds${params ? `?${params}` : ""}`)
  },
  createRefund: (data: CreateRefundRequest) => apiClient.post<ApiResponse<FeeRefund>>("/fee-refunds", data),

  // Summary
  getFeeSummary: (filters?: Record<string, string>) => {
    const params = filters ? new URLSearchParams(filters).toString() : ""
    return apiClient.get<ApiResponse<FeeSummary>>(`/fees${params ? `?${params}` : ""}`)
  },
  getInsights: (filters?: Record<string, string>) => {
    const params = filters ? new URLSearchParams(filters).toString() : ""
    return apiClient.get<ApiResponse<FeeInsights>>(`/fees/insights${params ? `?${params}` : ""}`)
  },
}
