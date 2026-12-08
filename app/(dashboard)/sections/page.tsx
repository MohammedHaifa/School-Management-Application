"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"

/**
 * Sections are managed under Academic Structure (courses → grades → sections).
 * Redirect old bookmarks to the unified workspace.
 */
export default function SectionsRedirectPage() {
  const router = useRouter()

  useEffect(() => {
    router.replace("/courses")
  }, [router])

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-3 text-muted-foreground">
      <Loader2 className="h-8 w-8 animate-spin" />
      <p className="text-sm">Redirecting to Academic Structure…</p>
    </div>
  )
}
