"use client"

import { useCallback } from "react"
import { useLocaleStore } from "@/stores/locale-store"
import { DEFAULT_LOCALE, isRtlLocale, type Locale } from "@/lib/i18n/config"
import { getMessage, interpolate } from "@/lib/i18n/translate"
import en from "@/lib/i18n/messages/en.json"
import ar from "@/lib/i18n/messages/ar.json"

const catalogs = {
  en,
  ar,
} as const

export type TranslateValues = Record<string, string | number>

export function useLocale(): Locale {
  return useLocaleStore((s) => s.locale)
}

export function useIsRtl(): boolean {
  return isRtlLocale(useLocale())
}

export function useTranslations(namespace?: string) {
  const locale = useLocale()

  return useCallback(
    (key: string, values?: TranslateValues) => {
      const fullKey = namespace ? `${namespace}.${key}` : key
      const raw =
        getMessage(catalogs[locale], fullKey) ??
        getMessage(catalogs[DEFAULT_LOCALE], fullKey) ??
        fullKey.split(".").pop() ??
        fullKey
      return interpolate(raw, values)
    },
    [locale, namespace],
  )
}
