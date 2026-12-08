import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { User, DomainResolveResponse } from "@/lib/api/types"
import { apiClient, clearCorporateAccessRevoked } from "@/lib/api/client"

interface AuthState {
  user: User | null
  token: string | null
  tenantId: string | null
  tenantInfo: DomainResolveResponse | null // Store full tenant info
  isAuthenticated: boolean
  isLoading: boolean
  setAuth: (user: User, token: string) => void
  setTenantInfo: (tenantInfo: DomainResolveResponse) => void // Updated method
  logout: () => void
  setLoading: (loading: boolean) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      tenantId: null,
      tenantInfo: null,
      isAuthenticated: false,
      isLoading: true,

      setAuth: (user, token) => {
        clearCorporateAccessRevoked()
        apiClient.setToken(token)
        const normalizedUser = {
          ...user,
          id: user.id || (user as { userId?: string }).userId || "",
        }
        // Company users never carry a school tenantId in the client (#13)
        if ((normalizedUser as { userType?: string } | null)?.userType === "company") {
          apiClient.setTenantId(null)
          set({
            user: normalizedUser,
            token,
            isAuthenticated: true,
            isLoading: false,
            tenantId: null,
            tenantInfo: null,
          })
          return
        }
        const previousTenantId = get().tenantId
        const nextTenantId = normalizedUser.tenantId || previousTenantId
        if (nextTenantId) apiClient.setTenantId(nextTenantId)
        const switchedSchool = Boolean(previousTenantId && nextTenantId && previousTenantId !== nextTenantId)
        set({
          user: normalizedUser,
          token,
          isAuthenticated: true,
          isLoading: false,
          tenantId: nextTenantId ?? null,
          tenantInfo: switchedSchool ? null : get().tenantInfo,
        })
      },

      setTenantInfo: (tenantInfo) => {
        // Domain resolve is tenant-host only; still guard against company sessions
        const currentUser = get().user as { userType?: string } | null
        if (currentUser?.userType === "company") {
          apiClient.setTenantId(null)
          set({ tenantId: null, tenantInfo: null })
          return
        }
        if (!tenantInfo?.id) return
        apiClient.setTenantId(tenantInfo.id)
        set({ tenantId: tenantInfo.id, tenantInfo })
      },

      logout: () => {
        apiClient.setToken(null)
        apiClient.setTenantId(null)
        set({
          user: null,
          token: null,
          tenantId: null,
          tenantInfo: null,
          isAuthenticated: false,
          isLoading: false,
        })
      },

      setLoading: (loading) => set({ isLoading: loading }),
    }),
    {
      name: "auth-storage",
      // Do not persist JWT — it lives in an httpOnly cookie. Keep user profile only.
      partialize: (state) => ({
        user: state.user,
        tenantId: state.tenantId,
        tenantInfo: state.tenantInfo,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          // Token is never restored from storage; cookie carries the session
          state.token = null
          apiClient.setToken(null)
          const persisted = state.user as { id?: string; userId?: string } | null
          if (persisted && !persisted.id && persisted.userId) {
            state.user = { ...persisted, id: persisted.userId } as typeof state.user
          }
          state.setLoading(false)
          // Company sessions must not restore a school tenantId (#13)
          const isCompany =
            (state.user as { userType?: string } | null)?.userType === "company"
          if (isCompany) {
            state.tenantId = null
            state.tenantInfo = null
            apiClient.setTenantId(null)
          } else if (state.tenantId) {
            apiClient.setTenantId(state.tenantId)
          }
        }
      },
    },
  ),
)
