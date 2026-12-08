import { apiClient } from "./client"
import type { ApiResponse } from "./types"
import type { CertificateType, CertificateTypeInput } from "@/lib/print/certificate"

export const certificatesApi = {
  list: async (): Promise<CertificateType[]> => {
    const response = await apiClient.get<ApiResponse<CertificateType[]>>("/settings/certificates")
    return Array.isArray(response.data) ? response.data : []
  },
  getById: async (id: string): Promise<CertificateType> => {
    const response = await apiClient.get<ApiResponse<CertificateType>>(`/settings/certificates/${id}`)
    return response.data
  },
  create: async (data: CertificateTypeInput): Promise<CertificateType> => {
    const response = await apiClient.post<ApiResponse<CertificateType>>("/settings/certificates", data)
    return response.data
  },
  update: async (id: string, data: CertificateTypeInput): Promise<CertificateType> => {
    const response = await apiClient.put<ApiResponse<CertificateType>>(`/settings/certificates/${id}`, data)
    return response.data
  },
  remove: async (id: string): Promise<void> => {
    await apiClient.delete<ApiResponse<null>>(`/settings/certificates/${id}`)
  },
}
