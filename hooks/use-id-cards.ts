import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { idCardsApi } from "@/lib/api/id-cards"
import type { IdCardTemplate } from "@/lib/print/id-card"

export function useIdCardTemplate() {
  return useQuery({
    queryKey: ["id-card-template"],
    queryFn: () => idCardsApi.get(),
  })
}

export function useSaveIdCardTemplate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (template: IdCardTemplate) => idCardsApi.save(template),
    onSuccess: (data) => {
      queryClient.setQueryData(["id-card-template"], data)
      toast.success("ID card template saved")
    },
    onError: (error: Error) => {
      toast.error("Could not save ID card", { description: error.message })
    },
  })
}
