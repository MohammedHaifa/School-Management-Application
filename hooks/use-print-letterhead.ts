"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { printLetterheadApi } from "@/lib/api/print-letterhead"
import type { PrintLetterheadConfig } from "@/lib/print/letterhead"

export function usePrintLetterhead(enabled = true) {
  return useQuery({
    queryKey: ["print-letterhead"],
    queryFn: () => printLetterheadApi.get(),
    enabled,
  })
}

export function useSavePrintLetterhead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (letterhead: PrintLetterheadConfig) => printLetterheadApi.save(letterhead),
    onSuccess: (data) => {
      queryClient.setQueryData(["print-letterhead"], data)
      toast.success("Letterhead saved")
    },
    onError: (error: Error) => {
      toast.error("Could not save letterhead", { description: error.message })
    },
  })
}
