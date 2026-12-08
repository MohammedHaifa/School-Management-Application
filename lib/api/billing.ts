import { apiClient } from "./client"
import type { ApiResponse } from "./types"

export type BillingInstallmentPlan = "upfront" | "two" | "quarterly" | "monthly"
export type BillingOveragePolicy = "block" | "allow"
export type BillingPaymentMethod = "upi" | "neft" | "cash" | "cheque" | "other"
export type SubscriptionStatus = "pending" | "partial" | "paid" | "overdue"

export interface BillingListRow {
  tenantId: string
  schoolName: string
  logo: string | null
  city: string
  plan: string
  annualAmount: number
  periodStart: string
  periodEnd: string
  paid: number
  due: number
  subscriptionStatus: SubscriptionStatus
  smsUsed: number
  smsLimit: number
  whatsappUsed: number
  whatsappLimit: number
}

export interface BillingKpis {
  schoolCount: number
  contracted: number
  collected: number
  outstanding: number
  overdueCount: number
  smsSent: number
  smsIncluded: number
  whatsappSent: number
  whatsappIncluded: number
}

export interface BillingInstallment {
  id: string
  sequence: number
  dueDate: string
  amount: number
  paid: number
  remaining: number
  status: "pending" | "paid" | "overdue"
  payments: Array<{
    id: string
    amount: number
    paidAt: string
    method: BillingPaymentMethod
    reference: string | null
    notes: string | null
  }>
}

export interface TenantBilling {
  tenant: {
    id: string
    schoolName: string
    logo: string | null
    plan: string
    city: string
  }
  profile: {
    id: string
    tenantId: string
    annualAmount: number
    periodStart: string
    periodEnd: string
    installmentPlan: BillingInstallmentPlan
    smsMonthlyLimit: number
    whatsappMonthlyLimit: number
    overagePolicy: BillingOveragePolicy
    smsOverageRate: number
    whatsappOverageRate: number
    paid: number
    due: number
    subscriptionStatus: SubscriptionStatus
    scheduleLocked: boolean
  }
  installments: BillingInstallment[]
  payments: Array<{
    id: string
    amount: number
    paidAt: string
    method: BillingPaymentMethod
    reference: string | null
    notes: string | null
    installmentId: string
    installmentSequence: number
  }>
  messaging: {
    smsUsed: number
    smsLimit: number
    smsRemaining: number
    whatsappUsed: number
    whatsappLimit: number
    whatsappRemaining: number
    overagePolicy: BillingOveragePolicy
  }
}

export const billingApi = {
  list: () => apiClient.get<ApiResponse<{ kpis: BillingKpis; rows: BillingListRow[] }>>("/billing"),
  get: (tenantId: string) => apiClient.get<ApiResponse<TenantBilling>>(`/billing/${tenantId}`),
  update: (tenantId: string, data: Record<string, unknown>) =>
    apiClient.put<ApiResponse<TenantBilling>>(`/billing/${tenantId}`, data),
  recordPayment: (
    tenantId: string,
    data: {
      amount: number
      paidAt?: string
      method?: BillingPaymentMethod
      reference?: string
      notes?: string
      installmentId?: string
    },
  ) => apiClient.post<ApiResponse<TenantBilling>>(`/billing/${tenantId}/payments`, data),
}
