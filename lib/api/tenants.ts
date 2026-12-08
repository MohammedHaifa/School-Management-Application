import { apiClient } from "./client"
import type {
  Tenant,
  CreateTenantRequest,
  CreateTenantResponse,
  UpdateTenantRequest,
  PaginatedResponse,
  ApiResponse,
  TenantModuleCatalogItem,
  TenantModulesResponse,
} from "./types"

export const tenantsApi = {
  getAll: (params?: Record<string, string>) => apiClient.get<PaginatedResponse<Tenant> | Tenant[]>("/tenants", params),

  getById: (id: string) => apiClient.get<Tenant>(`/tenants/${id}`),

  create: (data: CreateTenantRequest) =>
    apiClient.post<ApiResponse<CreateTenantResponse>>("/tenants", data),

  validateAdminInvite: (token: string) =>
    apiClient.get<
      ApiResponse<{ fullName: string; phone: string; email: string; schoolName: string }>
    >(`/tenants/invite/${token}`),

  registerAdmin: (data: { token: string; password: string }) =>
    apiClient.post<ApiResponse<{ email: string; message: string }>>("/tenants/register", data),

  update: (id: string, data: UpdateTenantRequest) => apiClient.put<Tenant>(`/tenants/${id}`, data),

  delete: (id: string) => apiClient.delete<void>(`/tenants/${id}`),

  getModuleCatalog: () => apiClient.get<ApiResponse<{ catalog: TenantModuleCatalogItem[] }>>("/tenants/modules"),

  getTenantModules: (id: string) =>
    apiClient.get<ApiResponse<TenantModulesResponse>>(`/tenants/${id}/modules`),

  replaceTenantModules: (id: string, enabled: string[]) =>
    apiClient.put<ApiResponse<{ previous: string[]; enabled: string[] }>>(`/tenants/${id}/modules`, { enabled }),
}
