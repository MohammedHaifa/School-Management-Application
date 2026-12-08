"use client"

import { useLayoutEffect, useState, type ReactNode } from "react"
import { applyLocaleToDocument, isLocale, type Locale } from "@/lib/i18n/config"
import { useLocaleStore } from "@/stores/locale-store"

export function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale
  children: ReactNode
}) {
  useState(() => {
    if (isLocale(initialLocale)) {
      useLocaleStore.setState({ locale: initialLocale })
    }
  })

  const locale = useLocaleStore((s) => s.locale)

  useLayoutEffect(() => {
    applyLocaleToDocument(locale)
  }, [locale])

  return children
}
