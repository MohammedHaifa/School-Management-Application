import { config } from "@/lib/config"
import { isCorporateAccessRevoked } from "@/lib/auth/corporate-session.js"

interface RequestConfig extends RequestInit {
  params?: Record<string, string>
}

type CorporateRevokedHandler = (message: string) => void

let corporateRevokeNotified = false
let onCorporateAccessRevoked: CorporateRevokedHandler | null = null

/** Dashboard layout registers this. A second 401 during sign-out does not loop. */
export function setCorporateAccessRevokedHandler(handler: CorporateRevokedHandler | null) {
  onCorporateAccessRevoked = handler
}

export function clearCorporateAccessRevoked() {
  corporateRevokeNotified = false
}

function notifyCorporateAccessRevoked(message: string) {
  if (corporateRevokeNotified) return
  corporateRevokeNotified = true
  onCorporateAccessRevoked?.(message)
}

class ApiClient {
  private baseUrl: string
  private token: string | null = null
  private tenantId: string | null = null

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  /**
   * Keep JWT in memory only for optional Bearer fallback.
   * Session truth is the httpOnly cookie set by the login API.
   * Clears any legacy localStorage token.
   */
  setToken(token: string | null) {
    this.token = token
    if (typeof window !== "undefined") {
      // Migration: remove legacy localStorage JWT (XSS surface)
      localStorage.removeItem("auth_token")
    }
  }

  setTenantId(tenantId: string | null) {
    this.tenantId = tenantId
    if (typeof window !== "undefined") {
      if (tenantId) {
        localStorage.setItem("tenantId", tenantId)
      } else {
        localStorage.removeItem("tenantId")
      }
    }
  }

  getToken(): string | null {
    // Memory-only; cookie is sent automatically via credentials: "include"
    return this.token
  }

  getTenantId(): string | null {
    if (this.tenantId) return this.tenantId
    if (typeof window !== "undefined") {
      return localStorage.getItem("tenantId")
    }
    return null
  }

  private getHeaders(customHeaders?: HeadersInit): Headers {
    const headers = new Headers(customHeaders)

    if (!headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json")
    }

    // Optional Bearer when token is held in memory (same tab after login).
    // Cookie is the primary transport after refresh.
    // School context (#11) comes from Host → domain at login + JWT cookie — not x-tenant-id.
    const token = this.getToken()
    if (token) {
      headers.set("Authorization", `Bearer ${token}`)
    }

    return headers
  }

  private buildUrl(endpoint: string, params?: Record<string, string>): string {
    let base = this.baseUrl
    if (base.startsWith('/') && typeof window !== 'undefined') {
      base = `${window.location.origin}${base}`
    }
    const url = new URL(`${base}${endpoint}`)
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        url.searchParams.append(key, value)
      })
    }
    return url.toString()
  }

  async request<T>(endpoint: string, options: RequestConfig = {}): Promise<T> {
    const { params, headers: customHeaders, ...fetchOptions } = options

    const url = this.buildUrl(endpoint, params)
    const headers = this.getHeaders(customHeaders)

    const response = await fetch(url, {
      ...fetchOptions,
      headers,
      // Send httpOnly auth cookie on same-origin (and configured) API calls
      credentials: "include",
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: "An error occurred" }))
      const message =
        error.message ||
        error.error ||
        error.detail?.error ||
        (typeof error.detail === "string" ? error.detail : null) ||
        "Request failed"
      if (isCorporateAccessRevoked(response.status, error)) {
        notifyCorporateAccessRevoked(
          error.message || "This campus is no longer available. Sign in again.",
        )
      }
      throw new ApiError(response.status, message, error)
    }

    if (response.status === 204 || response.status === 205) {
      return undefined as T
    }
    const text = await response.text()
    if (!text) return undefined as T
    return JSON.parse(text) as T
  }

  get<T>(endpoint: string, params?: Record<string, string>): Promise<T> {
    return this.request<T>(endpoint, { method: "GET", params })
  }

  post<T>(endpoint: string, data?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: "POST",
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  put<T>(endpoint: string, data?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: "PUT",
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  patch<T>(endpoint: string, data?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: "PATCH",
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: "DELETE" })
  }
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public data?: unknown,
  ) {
    super(message)
    this.name = "ApiError"
  }
}

export const apiClient = new ApiClient(config.apiBaseUrl)
