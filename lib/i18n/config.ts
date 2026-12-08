export const LOCALES = ["en", "ar"] as const

export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = "en"

export const LOCALE_COOKIE = "edzul-locale"

export const LOCALE_STORAGE_KEY = "locale-storage"

export const RTL_LOCALES: readonly Locale[] = ["ar"]

export function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "ar"
}

export function isRtlLocale(locale: Locale): boolean {
  return locale === "ar"
}

export function localeDir(locale: Locale): "ltr" | "rtl" {
  return isRtlLocale(locale) ? "rtl" : "ltr"
}

export function applyLocaleToDocument(locale: Locale) {
  if (typeof document === "undefined") return
  const root = document.documentElement
  root.lang = locale
  root.dir = localeDir(locale)
  document.cookie = `${LOCALE_COOKIE}=${locale};path=/;max-age=31536000;samesite=lax`
}
