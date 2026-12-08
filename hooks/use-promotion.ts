import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "@/components/ui/sonner"
import { promotionApi } from "@/lib/api/promotion"
import type { PromotionDecision } from "@/lib/api/promotion"

export function usePromotionPathway() {
  return useQuery({
    queryKey: ["promotion-pathway"],
    queryFn: async () => {
      const res = await promotionApi.getPathway()
      return res.data.rows
    },
  })
}

export function useSavePromotionPathway() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (items: Array<{ gradeId: string; sortOrder: number; nextGradeId: string | null }>) =>
      promotionApi.savePathway(items),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["promotion-pathway"] })
      qc.invalidateQueries({ queryKey: ["grades"] })
      toast.success("Grade pathway saved")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to save grade pathway")
    },
  })
}

export function usePromotionPreview(sourceYearId: string | null) {
  return useQuery({
    queryKey: ["promotion-preview", sourceYearId],
    queryFn: async () => {
      const res = await promotionApi.preview(sourceYearId!)
      return res.data
    },
    enabled: !!sourceYearId,
  })
}

export function useApplyPromotion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: {
      sourceYearId: string
      targetYearId: string
      decisions: PromotionDecision[]
    }) => promotionApi.apply(data),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["students"] })
      qc.invalidateQueries({ queryKey: ["enrollments"] })
      qc.invalidateQueries({ queryKey: ["promotion-preview"] })
      const summary = res.data
      toast.success("Promotion applied", {
        description: `${summary.promoted} promoted, ${summary.repeated} repeating, ${summary.graduated} graduated, ${summary.left} left.`,
      })
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to apply promotion")
    },
  })
}
