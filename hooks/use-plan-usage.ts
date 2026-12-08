import { useQuery } from "@tanstack/react-query"
import { planUsageApi } from "@/lib/api/plan-usage"

export function usePlanUsage() {
  return useQuery({
    queryKey: ["plan-usage"],
    queryFn: async () => {
      const res = await planUsageApi.get()
      return res.data
    },
  })
}
