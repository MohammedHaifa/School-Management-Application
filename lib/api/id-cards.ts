import { apiClient } from "./client"
import type { ApiResponse } from "./types"
import type { IdCardPayload, IdCardTemplate } from "@/lib/print/id-card"

export const idCardsApi = {
  get: async (): Promise<IdCardPayload> => {
    const response = await apiClient.get<ApiResponse<IdCardPayload>>("/settings/id-cards")
    return response.data
  },
  save: async (template: IdCardTemplate): Promise<IdCardPayload> => {
    const response = await apiClient.put<ApiResponse<IdCardPayload>>("/settings/id-cards", template)
    return response.data
  },
}
