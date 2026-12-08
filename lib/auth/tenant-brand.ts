import type { DomainResolveResponse } from "@/lib/api/types"

/** Pull a tenant record out of the various API envelopes we actually get back. */
export function normalizeTenantInfo(payload: unknown): DomainResolveResponse | null {
  if (!payload || typeof payload !== "object") return null

  const obj = payload as Record<string, unknown>
  const nested = obj.data
  const hasOwnName = typeof obj.schoolName === "string" && obj.schoolName.trim().length > 0

  if (!hasOwnName && nested && typeof nested === "object") {
    return normalizeTenantInfo(nested)
  }

  const schoolName = typeof obj.schoolName === "string" ? obj.schoolName.trim() : ""
  const id = typeof obj.id === "string" ? obj.id : ""
  if (!id && !schoolName) return null

  return obj as unknown as DomainResolveResponse
}
