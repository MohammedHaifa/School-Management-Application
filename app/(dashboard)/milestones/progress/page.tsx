"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

/** Progress is shown on the main milestones page; keep route for mock parity / deep links. */
export default function MilestoneProgressRedirect() {
  const router = useRouter()
  useEffect(() => {
    router.replace("/milestones")
  }, [router])
  return null
}
