import { apiClient } from "./client"
import type { ApiResponse } from "./types"

export interface ReferralUser {
  id: string
  name: string
  phone: string
  createdAt: string
}

export interface ReferralRow {
  tenantId: string
  schoolName: string
  logo: string | null
  city: string
  referralUserIds: string[]
  referrers: ReferralUser[]
}

export interface ReferralsOverview {
  users: ReferralUser[]
  rows: ReferralRow[]
}

export const referralsApi = {
  list: () => apiClient.get<ApiResponse<ReferralsOverview>>("/referrals"),
  createUser: (data: { name: string; phone: string }) =>
    apiClient.post<ApiResponse<ReferralUser>>("/referrals/users", data),
  setTenantReferrers: (tenantId: string, referralUserIds: string[]) =>
    apiClient.put<ApiResponse<ReferralsOverview>>(`/referrals/${tenantId}`, { referralUserIds }),
}
