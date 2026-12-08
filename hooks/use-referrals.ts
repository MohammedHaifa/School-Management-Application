import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "@/components/ui/sonner"
import { referralsApi } from "@/lib/api/referrals"

export function useReferrals() {
  return useQuery({
    queryKey: ["referrals"],
    queryFn: async () => {
      const res = await referralsApi.list()
      return res.data
    },
  })
}

export function useCreateReferralUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { name: string; phone: string }) => referralsApi.createUser(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["referrals"] })
      toast.success("Referral user added")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to add referral user")
    },
  })
}

export function useSetTenantReferrers() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ tenantId, referralUserIds }: { tenantId: string; referralUserIds: string[] }) =>
      referralsApi.setTenantReferrers(tenantId, referralUserIds),
    onSuccess: (res) => {
      if (res.data) {
        queryClient.setQueryData(["referrals"], res.data)
      } else {
        queryClient.invalidateQueries({ queryKey: ["referrals"] })
      }
      toast.success("Referrals updated")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to update referrals")
    },
  })
}
