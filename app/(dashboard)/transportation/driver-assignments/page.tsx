"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export default function DriverAssignmentsPage() {
  const router = useRouter()
  useEffect(() => {
    router.replace("/transportation/vehicles?tab=drivers")
  }, [router])
  return null
}
