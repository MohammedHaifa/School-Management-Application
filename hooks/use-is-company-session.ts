"use client"

import { useAuthStore } from "@/stores/auth-store"

/** True only for a signed-in company user. Host type is not identity. */
export function useIsCompanySession() {
  const userType = useAuthStore((s) => (s.user as { userType?: string } | null)?.userType)
  return userType === "company"
}
