import { apiClient } from "./client"
import type { ApiResponse } from "./types"

export type PocketMoneyMethod = "cash" | "upi" | "bank_transfer" | "cheque" | "card" | "online"

export type PocketMoneyEntryType = "deposit" | "disbursement"

export type PocketMoneyEntry = {
  id: string
  enrollmentId: string
  academicYearId: string
  type: PocketMoneyEntryType
  amount: number
  method: PocketMoneyMethod | string
  entryDate: string
  notes?: string | null
  partyName?: string | null
  slipNumber?: string | null
  isVoided: boolean
  voidReason?: string | null
  voidedAt?: string | null
  createdAt: string
  createdBy?: { id: string; fullName: string } | null
}

export type PocketMoneyWallet = {
  enrollmentId: string
  academicYearId: string
  academicYear?: { id: string; name: string } | null
  student?: { id: string; firstName: string; lastName: string; name: string } | null
  studentId?: string | null
  rollNumber?: string | null
  grade?: { id: string; name: string } | null
  section?: { id: string; name: string } | null
  hostelOptedIn: boolean
  room?: {
    id: string
    roomNumber: string | null
    typeName?: string | null
    blockId?: string | null
    blockName?: string | null
  } | null
  balance: number
  deposited: number
  disbursed: number
  lastDisbursedAt?: string | null
  lastDisbursedAmount?: number | null
  entries?: PocketMoneyEntry[]
}

export type PocketMoneySummary = {
  held: number
  walletCount: number
  depositedThisMonth: number
  disbursedThisMonth: number
  zeroBalanceCount: number
  blocks?: { id: string; name: string }[]
}

export type PocketMoneyFilters = {
  academicYearId?: string
  audience?: "hostelers" | "day_scholars" | "all"
  blockId?: string
  balance?: "zero" | "nonzero"
  search?: string
}

export type CreatePocketMoneyEntryRequest = {
  enrollmentId: string
  amount: number
  method?: PocketMoneyMethod
  entryDate?: string
  partyName?: string
  notes?: string
  academicYearId?: string
}

function query(filters?: Record<string, string | undefined>) {
  const params = new URLSearchParams()
  Object.entries(filters || {}).forEach(([key, value]) => {
    if (value) params.set(key, value)
  })
  const qs = params.toString()
  return qs ? `?${qs}` : ""
}

export const pocketMoneyApi = {
  list: (filters?: PocketMoneyFilters) =>
    apiClient.get<ApiResponse<PocketMoneyWallet[]>>(`/pocket-money${query(filters)}`),
  summary: (filters?: PocketMoneyFilters) =>
    apiClient.get<ApiResponse<PocketMoneySummary>>(`/pocket-money/summary${query(filters)}`),
  getWallet: (enrollmentId: string, academicYearId?: string) =>
    apiClient.get<ApiResponse<PocketMoneyWallet>>(
      `/pocket-money/${enrollmentId}${query({ academicYearId })}`,
    ),
  deposit: (data: CreatePocketMoneyEntryRequest) =>
    apiClient.post<ApiResponse<PocketMoneyWallet>>("/pocket-money/deposits", data),
  disburse: (data: CreatePocketMoneyEntryRequest) =>
    apiClient.post<ApiResponse<PocketMoneyWallet>>("/pocket-money/disbursements", data),
  voidEntry: (id: string, reason: string) =>
    apiClient.post<ApiResponse<PocketMoneyWallet>>(`/pocket-money/entries/${id}/void`, { reason }),
  getMyChildren: () => apiClient.get<ApiResponse<PocketMoneyWallet[]>>("/parent/pocket-money"),
}
