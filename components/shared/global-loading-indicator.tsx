"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { useIsFetching, useIsMutating } from "@tanstack/react-query"
import { AppLoader } from "./app-loader"
import { useTranslations } from "@/lib/i18n/use-translations"
import { cn } from "@/lib/utils"

const OVERLAY_DELAY_MS = 150
const NAV_SAFETY_MS = 800
const BAR_HOLD_MS = 120

/**
 * Global loading indicator.
 *
 * - A slim, brand-colored progress bar is pinned to the top of the viewport and
 *   shown whenever any TanStack Query fetch/mutation is in flight OR a route
 *   navigation is underway.
 * - If a navigation takes longer than a short threshold (e.g. server compiling,
 *   slow network, or a page that fetches data on mount), a full-screen branded
 *   loader overlay is shown so the user never sees a blank/stuck screen while
 *   switching pages or modules.
 */
export function GlobalLoadingIndicator() {
  const pathname = usePathname()
  const fetching = useIsFetching()
  const mutating = useIsMutating()
  const t = useTranslations("common")

  const dataBusy = fetching > 0 || mutating > 0

  const [barVisible, setBarVisible] = useState(false)
  const [overlayVisible, setOverlayVisible] = useState(false)

  const firstRender = useRef(true)
  const navigating = useRef(false)
  const dataStarted = useRef(false)

  const overlayTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const navTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const barTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const finishNavigation = useCallback(() => {
    navigating.current = false
    setOverlayVisible(false)
    if (overlayTimer.current) {
      clearTimeout(overlayTimer.current)
      overlayTimer.current = null
    }
    if (navTimer.current) {
      clearTimeout(navTimer.current)
      navTimer.current = null
    }
  }, [])

  // Detect route changes (module / page switching).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }

    navigating.current = true
    dataStarted.current = false
    setBarVisible(true)

    // Only show the blocking overlay when navigation is noticeably slow, so
    // fast transitions don't flash a loader.
    if (overlayTimer.current) clearTimeout(overlayTimer.current)
    overlayTimer.current = setTimeout(() => {
      if (navigating.current) setOverlayVisible(true)
    }, OVERLAY_DELAY_MS)

    // Safety net so the loader can never get stuck.
    if (navTimer.current) clearTimeout(navTimer.current)
    navTimer.current = setTimeout(finishNavigation, NAV_SAFETY_MS)

    return () => {
      if (overlayTimer.current) clearTimeout(overlayTimer.current)
      if (navTimer.current) clearTimeout(navTimer.current)
    }
  }, [pathname, finishNavigation])

  // Track data fetching/mutation activity.
  useEffect(() => {
    if (dataBusy) {
      if (navigating.current) dataStarted.current = true
      if (barTimer.current) clearTimeout(barTimer.current)
      setBarVisible(true)
      return
    }

    // Data has settled. If we were navigating and at least one query had started,
    // the navigation is effectively complete.
    if (navigating.current && dataStarted.current) {
      finishNavigation()
    }

    // Hold the bar briefly after activity ends to avoid a flicker.
    if (barTimer.current) clearTimeout(barTimer.current)
    barTimer.current = setTimeout(() => setBarVisible(false), BAR_HOLD_MS)

    return () => {
      if (barTimer.current) clearTimeout(barTimer.current)
    }
  }, [dataBusy, finishNavigation])

  return (
    <>
      <div
        className={cn("global-route-progress", barVisible && "global-route-progress--active")}
        role="progressbar"
        aria-label={t("loading")}
        aria-hidden={!barVisible}
      />
      {overlayVisible && (
        <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-background/70 backdrop-blur-sm">
          <AppLoader size="md" label={t("loading")} />
        </div>
      )}
    </>
  )
}
