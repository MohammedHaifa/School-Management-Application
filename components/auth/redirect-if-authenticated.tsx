"use client"

import { Loader2 } from "lucide-react"
import { useRedirectIfAuthenticated } from "@/hooks/use-redirect-if-authenticated"

/** Full-screen hold while a signed-in visitor is sent to their app home. */
export function RedirectIfAuthenticated({ children }: { children: React.ReactNode }) {
  const isRedirecting = useRedirectIfAuthenticated()

  if (isRedirecting) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return <>{children}</>
}
