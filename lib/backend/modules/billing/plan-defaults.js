export const PLAN_DEFAULTS = {
  free: { annualAmount: 0, smsMonthlyLimit: 100, whatsappMonthlyLimit: 100, installmentPlan: "upfront" },
  starter: { annualAmount: 180000, smsMonthlyLimit: 500, whatsappMonthlyLimit: 500, installmentPlan: "two" },
  growth: { annualAmount: 300000, smsMonthlyLimit: 5000, whatsappMonthlyLimit: 5000, installmentPlan: "two" },
  enterprise: { annualAmount: 600000, smsMonthlyLimit: 10000, whatsappMonthlyLimit: 10000, installmentPlan: "two" },
}

export function defaultsForPlan(plan) {
  return PLAN_DEFAULTS[plan] || PLAN_DEFAULTS.growth
}
