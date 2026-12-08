"use client"

import { useEffect } from "react"
import { useAuthStore } from "@/stores/auth-store"
import { useIsCompanySession } from "@/hooks/use-is-company-session"
import { ensureServiceWorkerRegistration, subscribeToWebPush } from "@/lib/pwa/web-push-client"

export function ServiceWorkerRegister() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const isCompanySession = useIsCompanySession()

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      try {
        await ensureServiceWorkerRegistration()
        if (cancelled || !isAuthenticated || isCompanySession) return
        await subscribeToWebPush()
      } catch (error) {
        console.error("[pwa] push subscription failed", error)
      }
    }

    if (document.readyState === "complete") {
      void run()
    } else {
      window.addEventListener("load", () => void run(), { once: true })
    }

    return () => {
      cancelled = true
    }
  }, [isAuthenticated, isCompanySession])

  return null
}
