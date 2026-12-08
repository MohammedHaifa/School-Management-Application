"use client"

import { useQuery } from "@tanstack/react-query"
import { getPayrollInsights } from "@/lib/api/payroll"

export function usePayrollInsights(params?: Record<string, string>) {
  return useQuery({
    queryKey: ["payroll-insights", params],
    queryFn: () => getPayrollInsights(params),
  })
}
