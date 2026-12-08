"use client"

import { LoginForm } from "@/components/auth/login-form"
import { ThemeToggle } from "@/components/shared/theme-toggle"
import { LanguageSwitcher } from "@/components/shared/language-switcher"
import { useTranslations } from "@/lib/i18n/use-translations"
import { EduXWordmark } from "@/components/layout/app-brand"

export function CompanyLoginView() {
  const t = useTranslations("auth")
  const [titleFirst, titleSecond] = t("companyTitle").split("\n")

  return (
    <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-hidden lg:flex-row">
      <div className="relative hidden min-w-0 overflow-hidden gradient-primary lg:flex lg:min-h-screen lg:w-1/2 lg:flex-col">
        <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-20" />
        <div className="relative z-10 flex h-full flex-1 flex-col justify-between p-12 text-white">
          <div className="inline-flex items-center rounded-2xl bg-white px-4 py-3 shadow-sm">
            <EduXWordmark height={44} />
          </div>

          <div className="space-y-6">
            <h1 className="text-4xl font-bold leading-tight">
              {titleFirst}
              {titleSecond ? (
                <>
                  <br />
                  {titleSecond}
                </>
              ) : null}
            </h1>
            <p className="text-lg text-white/80 max-w-md">{t("companyDescription")}</p>
          </div>

          <p className="text-sm text-white/60">
            {t("companyFooter")} ·{" "}
            <a href="/school-os" className="underline decoration-white/30 underline-offset-4 hover:decoration-white">
              EduX School OS
            </a>
          </p>
        </div>

        <div className="absolute -bottom-32 -end-32 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -top-32 -end-32 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
      </div>

      <div className="flex min-h-screen w-full min-w-0 flex-1 flex-col lg:min-h-0 lg:w-1/2">
        <div className="flex items-center justify-between p-6">
          <div className="lg:hidden">
            <EduXWordmark height={32} />
          </div>
          <div className="ms-auto flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center px-6 py-12">
          <div className="w-full max-w-sm space-y-8">
            <div className="space-y-2 text-center">
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">{t("companySignIn")}</h2>
              <p className="text-sm text-muted-foreground">{t("companySubtitle")}</p>
            </div>

            <LoginForm />

            <p className="text-center text-sm text-muted-foreground">
              {t("needAccess")}{" "}
              <a href="#" className="font-medium text-primary hover:text-primary/80 transition-colors">
                {t("contactIt")}
              </a>
            </p>
          </div>
        </div>

        <div className="p-6 text-center text-xs text-muted-foreground">
          {t("agreePrefix")}{" "}
          <a href="#" className="underline hover:text-foreground transition-colors">
            {t("terms")}
          </a>{" "}
          {t("and")}{" "}
          <a href="#" className="underline hover:text-foreground transition-colors">
            {t("privacy")}
          </a>
        </div>
      </div>
    </div>
  )
}
