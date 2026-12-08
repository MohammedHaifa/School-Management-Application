import { apiClient } from "./client"
import type { ApiResponse } from "./types"

export type PlanUsageStatus = "pending" | "partial" | "paid" | "overdue"

export interface PlanUsage {
  tenant: {
    schoolName: string
    plan: string
  }
  subscription: {
    periodStart: string
    periodEnd: string
    annualAmount: number
    paid: number
    due: number
    status: PlanUsageStatus
    installmentPlan: "upfront" | "two" | "quarterly" | "monthly"
  }
  installments: Array<{
    sequence: number
    dueDate: string
    amount: number
    paid: number
    remaining: number
    status: "pending" | "paid" | "overdue"
  }>
  messaging: {
    periodLabel: string
    smsUsed: number
    smsLimit: number
    smsRemaining: number
    whatsappUsed: number
    whatsappLimit: number
    whatsappRemaining: number
    overagePolicy: "block" | "allow"
  }
}

export const planUsageApi = {
  get: () => apiClient.get<ApiResponse<PlanUsage>>("/settings/plan-usage"),
}
