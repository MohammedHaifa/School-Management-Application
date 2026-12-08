"use client"

import * as React from "react"
import { Check, Languages } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LOCALES, type Locale } from "@/lib/i18n/config"
import { useLocaleStore } from "@/stores/locale-store"
import { useTranslations } from "@/lib/i18n/use-translations"

const NATIVE_LABELS: Record<Locale, string> = {
  en: "English",
  ar: "العربية",
}

export function LanguageSwitcher() {
  const locale = useLocaleStore((s) => s.locale)
  const setLocale = useLocaleStore((s) => s.setLocale)
  const t = useTranslations("language")
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <Button
        variant="ghost"
        size="icon"
        className="border border-border/70 bg-background/70 text-foreground shadow-sm"
        disabled
        aria-label={t("switchTo")}
      >
        <Languages className="h-4 w-4" />
      </Button>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative border border-border/70 bg-background/70 text-foreground shadow-sm hover:border-primary/30 hover:bg-accent hover:text-accent-foreground dark:bg-background/55"
          aria-label={t("switchTo")}
          title={t("label")}
        >
          <Languages className="h-4 w-4" />
          <span className="sr-only">{t("switchTo")}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44 rounded-xl border-border/70 p-1.5 shadow-xl">
        {LOCALES.map((option) => {
          const isActive = locale === option
          return (
            <DropdownMenuItem
              key={option}
              onClick={() => setLocale(option)}
              className={
                isActive
                  ? "rounded-lg bg-primary/10 text-primary focus:bg-primary/15 focus:text-primary"
                  : "rounded-lg"
              }
            >
              <span className="min-w-0 flex-1 text-sm font-medium">{NATIVE_LABELS[option]}</span>
              {isActive && <Check className="ms-2 h-4 w-4 shrink-0" />}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
