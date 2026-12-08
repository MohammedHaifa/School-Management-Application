import { apiClient } from "./client"
import type { ApiResponse } from "./types"
import type { PrintLetterheadConfig, PrintLetterheadPayload } from "@/lib/print/letterhead"

export const printLetterheadApi = {
  get: async (): Promise<PrintLetterheadPayload> => {
    const response = await apiClient.get<ApiResponse<PrintLetterheadPayload>>("/settings/print-letterhead")
    return response.data
  },

  save: async (letterhead: PrintLetterheadConfig): Promise<PrintLetterheadPayload> => {
    const response = await apiClient.put<ApiResponse<PrintLetterheadPayload>>(
      "/settings/print-letterhead",
      letterhead,
    )
    return response.data
  },
}
