"use client"

import type React from "react"

import { ThemeProvider } from "./theme-provider"
import { QueryProvider } from "./query-provider"
import { LocaleProvider } from "./locale-provider"
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register"
import { Toaster } from "@/components/ui/sonner"
import { EduXAppBar } from "@/components/edux-app/edux-app-bar"
import { GlobalLoadingIndicator } from "@/components/shared/global-loading-indicator"
import { useIsRtl } from "@/lib/i18n/use-translations"
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/config"

function LocaleToaster() {
  const isRtl = useIsRtl()
  return (
    <Toaster
      richColors
      position={isRtl ? "top-left" : "top-right"}
      visibleToasts={5}
      expand
    />
  )
}

export function Providers({
  children,
  initialLocale = DEFAULT_LOCALE,
}: {
  children: React.ReactNode
  initialLocale?: Locale
}) {
  return (
    <QueryProvider>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <LocaleProvider initialLocale={initialLocale}>
          <EduXAppBar />
          {children}
          <GlobalLoadingIndicator />
          <LocaleToaster />
          <ServiceWorkerRegister />
        </LocaleProvider>
      </ThemeProvider>
    </QueryProvider>
  )
}
