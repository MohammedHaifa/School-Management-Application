import { apiClient } from '@/lib/api/client'
import type { ApiResponse } from '@/lib/api/types'
import type { WeatherSnapshot } from '@/lib/dashboard/weather'

export type WeatherResponse = WeatherSnapshot & {
  reason?: string | null
}

export const weatherApi = {
  getCampus: async (): Promise<WeatherResponse> => {
    const res = await apiClient.get<ApiResponse<WeatherResponse>>('/weather')
    return res.data
  },
}
