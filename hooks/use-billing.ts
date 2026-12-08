import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "@/components/ui/sonner"
import { billingApi, type BillingPaymentMethod } from "@/lib/api/billing"

export function useBillingList() {
  return useQuery({
    queryKey: ["billing"],
    queryFn: async () => {
      const res = await billingApi.list()
      return res.data
    },
  })
}

export function useTenantBilling(tenantId: string) {
  return useQuery({
    queryKey: ["billing", tenantId],
    queryFn: async () => {
      const res = await billingApi.get(tenantId)
      return res.data
    },
    enabled: !!tenantId,
  })
}

export function useUpdateTenantBilling(tenantId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Record<string, unknown>) => billingApi.update(tenantId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["billing"] })
      queryClient.invalidateQueries({ queryKey: ["billing", tenantId] })
      toast.success("Billing settings saved")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to save billing")
    },
  })
}

export function useRecordBillingPayment(tenantId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: {
      amount: number
      paidAt?: string
      method?: BillingPaymentMethod
      reference?: string
      notes?: string
      installmentId?: string
    }) => billingApi.recordPayment(tenantId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["billing"] })
      queryClient.invalidateQueries({ queryKey: ["billing", tenantId] })
      toast.success("Payment recorded")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to record payment")
    },
  })
}
