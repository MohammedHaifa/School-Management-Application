import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  pocketMoneyApi,
  type CreatePocketMoneyEntryRequest,
  type PocketMoneyFilters,
} from "@/lib/api/pocket-money"
import { toast } from "@/components/ui/sonner"

export function usePocketMoneyWallets(filters?: PocketMoneyFilters) {
  return useQuery({
    queryKey: ["pocket-money", filters],
    queryFn: async () => {
      const response = await pocketMoneyApi.list(filters)
      return response.data || []
    },
  })
}

export function usePocketMoneySummary(filters?: PocketMoneyFilters) {
  return useQuery({
    queryKey: ["pocket-money-summary", filters],
    queryFn: async () => {
      const response = await pocketMoneyApi.summary(filters)
      return response.data
    },
  })
}

export function usePocketMoneyWallet(enrollmentId: string | null, academicYearId?: string) {
  return useQuery({
    queryKey: ["pocket-money-wallet", enrollmentId, academicYearId],
    queryFn: async () => {
      const response = await pocketMoneyApi.getWallet(enrollmentId!, academicYearId)
      return response.data
    },
    enabled: Boolean(enrollmentId),
  })
}

function invalidatePocketMoney(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["pocket-money"] })
  queryClient.invalidateQueries({ queryKey: ["pocket-money-summary"] })
  queryClient.invalidateQueries({ queryKey: ["pocket-money-wallet"] })
  queryClient.invalidateQueries({ queryKey: ["parent-pocket-money"] })
  queryClient.invalidateQueries({ queryKey: ["hostel-allocations"] })
}

export function useCreatePocketMoneyDeposit() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CreatePocketMoneyEntryRequest) => pocketMoneyApi.deposit(data),
    onSuccess: () => {
      invalidatePocketMoney(queryClient)
      toast.success("Deposit recorded")
    },
    onError: (error: Error) => toast.error(error.message || "Failed to record deposit"),
  })
}

export function useCreatePocketMoneyDisbursement() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CreatePocketMoneyEntryRequest) => pocketMoneyApi.disburse(data),
    onSuccess: () => {
      invalidatePocketMoney(queryClient)
      toast.success("Pocket money disbursed")
    },
    onError: (error: Error) => toast.error(error.message || "Failed to disburse"),
  })
}

export function useVoidPocketMoneyEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => pocketMoneyApi.voidEntry(id, reason),
    onSuccess: () => {
      invalidatePocketMoney(queryClient)
      toast.success("Entry voided")
    },
    onError: (error: Error) => toast.error(error.message || "Failed to void entry"),
  })
}

export function useParentPocketMoney() {
  return useQuery({
    queryKey: ["parent-pocket-money"],
    queryFn: async () => {
      const response = await pocketMoneyApi.getMyChildren()
      return response.data || []
    },
    staleTime: 3 * 60 * 1000,
  })
}
