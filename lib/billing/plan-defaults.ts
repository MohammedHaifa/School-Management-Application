export const PLAN_DEFAULTS = {
  free: { annualAmount: 0, smsMonthlyLimit: 100, whatsappMonthlyLimit: 100, installmentPlan: "upfront" as const },
  starter: { annualAmount: 180000, smsMonthlyLimit: 500, whatsappMonthlyLimit: 500, installmentPlan: "two" as const },
  growth: { annualAmount: 300000, smsMonthlyLimit: 5000, whatsappMonthlyLimit: 5000, installmentPlan: "two" as const },
  enterprise: { annualAmount: 600000, smsMonthlyLimit: 10000, whatsappMonthlyLimit: 10000, installmentPlan: "two" as const },
} as const

export type BillingPlanKey = keyof typeof PLAN_DEFAULTS

export function defaultsForPlan(plan: string) {
  if (plan in PLAN_DEFAULTS) return PLAN_DEFAULTS[plan as BillingPlanKey]
  return PLAN_DEFAULTS.growth
}
