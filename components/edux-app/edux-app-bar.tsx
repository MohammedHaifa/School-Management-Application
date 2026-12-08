"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { eduxAppOrigin } from "@/lib/edux/app-link"

/** Shown only inside the EduX phone app, on the school site. */
export function EduXAppBar() {
  const pathname = usePathname()
  const [show, setShow] = useState(false)

  useEffect(() => {
    const inApp = navigator.userAgent.includes("EduXApp")
    const onFinder = pathname === "/open" || pathname.startsWith("/open/")
    setShow(inApp && !onFinder)
  }, [pathname])

  if (!show) return null

  return (
    <div className="flex items-center justify-between gap-3 border-b bg-background px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-sm">
      <span className="font-medium text-foreground">EduX</span>
      <a className="font-medium text-primary" href={`${eduxAppOrigin()}/open?change=1`}>
        Change school
      </a>
    </div>
  )
}
