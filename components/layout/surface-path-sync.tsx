"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { useSurfaceMode } from "@/hooks/use-surface-mode"
import { useSurfaceStore } from "@/stores/surface-store"

/**
 * Keep Staff|Parent mode aligned when dual-role users navigate by URL.
 * Does not push routes — only updates persisted mode.
 */
export function SurfacePathSync() {
  const pathname = usePathname()
  const { isDual } = useSurfaceMode()
  const setMode = useSurfaceStore((s) => s.setMode)

  useEffect(() => {
    if (!isDual || !pathname) return
    if (pathname.startsWith("/parent-portal")) {
      setMode("parent")
      return
    }
    // Staff chrome for main staff surfaces
    if (
      pathname.startsWith("/dashboard") ||
      pathname.startsWith("/students") ||
      pathname.startsWith("/teachers") ||
      pathname.startsWith("/attendance") ||
      pathname.startsWith("/leave") ||
      pathname.startsWith("/fee") ||
      pathname.startsWith("/exams") ||
      pathname.startsWith("/timetable") ||
      pathname.startsWith("/users") ||
      pathname.startsWith("/roles") ||
      pathname.startsWith("/staff-") ||
      (pathname.startsWith("/student-dashboard") &&
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("from") === "staff")
    ) {
      setMode("staff")
    }
  }, [pathname, isDual, setMode])

  return null
}
