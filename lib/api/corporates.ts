import { apiClient } from "./client"
import type {
  ApiResponse,
  Corporate,
  CorporateCampusList,
  CorporateMasterDashboard,
  CorporateInvite,
  CorporateInvitePreview,
  CorporateStatus,
  TenantInviteChannel,
  User,
} from "./types"

export interface InviteCorporateAdminRequest {
  fullName: string
  email: string
  phone: string
  inviteChannel?: TenantInviteChannel
}

export const corporatesApi = {
  list: () => apiClient.get<ApiResponse<{ rows: Corporate[] }>>("/corporates"),

  get: (id: string) => apiClient.get<ApiResponse<Corporate>>(`/corporates/${id}`),

  create: (data: { name: string }) => apiClient.post<ApiResponse<Corporate>>("/corporates", data),

  update: (id: string, data: { name?: string; status?: CorporateStatus }) =>
    apiClient.put<ApiResponse<Corporate>>(`/corporates/${id}`, data),

  remove: (id: string) => apiClient.delete<ApiResponse<null>>(`/corporates/${id}`),

  linkCampus: (id: string, tenantId: string) =>
    apiClient.post<ApiResponse<Corporate>>(`/corporates/${id}/campuses`, { tenantId }),

  unlinkCampus: (id: string, tenantId: string) =>
    apiClient.delete<ApiResponse<Corporate>>(`/corporates/${id}/campuses/${tenantId}`),

  inviteAdmin: (id: string, data: InviteCorporateAdminRequest) =>
    apiClient.post<ApiResponse<Corporate & { invite: CorporateInvite }>>(`/corporates/${id}/admins`, data),

  resendInvite: (id: string, adminId: string, inviteChannel?: TenantInviteChannel) =>
    apiClient.post<ApiResponse<{ invite: CorporateInvite }>>(
      `/corporates/${id}/admins/${adminId}/invite`,
      inviteChannel ? { inviteChannel } : {},
    ),

  removeAdmin: (id: string, adminId: string) =>
    apiClient.delete<ApiResponse<Corporate>>(`/corporates/${id}/admins/${adminId}`),

  validateInvite: (token: string) =>
    apiClient.get<ApiResponse<CorporateInvitePreview>>(`/corporates/invite/${token}`),

  register: (data: { token: string; password: string }) =>
    apiClient.post<ApiResponse<{ email: string; message: string }>>("/corporates/register", data),

  myCampuses: () => apiClient.get<ApiResponse<CorporateCampusList>>("/auth/corporate/campuses"),

  masterDashboard: () =>
    apiClient.get<ApiResponse<CorporateMasterDashboard>>("/auth/corporate/dashboard"),

  switchCampus: (tenantId: string) =>
    apiClient.post<ApiResponse<{ token: string; user: User }>>("/auth/corporate/switch", { tenantId }),
}
