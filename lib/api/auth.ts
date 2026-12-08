import { apiClient } from "./client"
import type { LoginRequest, LoginResponse, DomainResolveRequest, DomainResolveResponse } from "./types"

export const authApi = {
  login: (data: LoginRequest) => apiClient.post<LoginResponse>("/auth/login", data),

  resolveDomain: (data: DomainResolveRequest) => apiClient.post<{data: DomainResolveResponse}>("/public/domain", data),

  /** School brand for the signed-in tenant (JWT tenantId). */
  getSessionTenant: () =>
    apiClient.get<{ status: string; data: DomainResolveResponse | null }>("/auth/tenant"),

  /** Clears server httpOnly cookie; also drops in-memory client token. */
  logout: async () => {
    try {
      await apiClient.post("/auth/logout")
    } finally {
      apiClient.setToken(null)
      apiClient.setTenantId(null)
    }
  },
}
