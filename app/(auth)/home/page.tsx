"use client"

import { useRef, useState } from "react"
import { LoginForm, type LoginFormHandle } from "@/components/auth/login-form"
import { ThemeToggle } from "@/components/shared/theme-toggle"
import { LanguageSwitcher } from "@/components/shared/language-switcher"
import { Button } from "@/components/ui/button"
import { GraduationCap, Loader2, MapPin, Phone, Mail, ArrowRight, ArrowLeft, Building2 } from "lucide-react"
import { useTranslations } from "@/lib/i18n/use-translations"
import { useDomainResolver } from "@/hooks/use-auth"
import { useRedirectIfAuthenticated } from "@/hooks/use-redirect-if-authenticated"
import { motion, AnimatePresence } from "framer-motion"
import Image from "next/image"

export default function TenantHomePage() {
  const isRedirecting = useRedirectIfAuthenticated()
  const { data: tenantInfo, isLoading, error } = useDomainResolver()
  const [showLogin, setShowLogin] = useState(false)
  const loginFormRef = useRef<LoginFormHandle>(null)
  const t = useTranslations("auth")
  const tCommon = useTranslations("common")
  const [welcomeFirst, welcomeSecond] = t("welcomeTitle").split("\n")

  if (isRedirecting) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center gap-4"
        >
          <div className="h-16 w-16 rounded-2xl gradient-primary flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-white" />
          </div>
          <p className="text-muted-foreground">{t("loadingInstitution")}</p>
        </motion.div>
      </div>
    )
  }

  // Error state - institution not found
  if (error || !tenantInfo) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background p-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full text-center space-y-6"
        >
          <div className="mx-auto h-20 w-20 rounded-2xl bg-destructive/10 flex items-center justify-center">
            <Building2 className="h-10 w-10 text-destructive" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-foreground">{t("institutionNotFound")}</h1>
            <p className="text-muted-foreground">{t("institutionNotFoundDescription")}</p>
          </div>
          <Button variant="outline" onClick={() => window.location.reload()}>
            {tCommon("tryAgain")}
          </Button>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-hidden lg:flex-row">
      {/* Left Panel - Institution Branding */}
      <div className="relative min-h-[50vh] w-full min-w-0 overflow-hidden gradient-primary lg:min-h-screen lg:w-1/2">
        <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-20" />

        {/* Decorative elements */}
        <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -top-32 -left-32 h-64 w-64 rounded-full bg-white/10 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between p-8 lg:p-12 h-full text-white">
          {/* Logo and School Name */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="flex min-w-0 items-center gap-4"
          >
            {tenantInfo.logo ? (
              <Image
                src={tenantInfo.logo || "/placeholder.svg"}
                alt={tenantInfo.schoolName}
                width={56}
                height={56}
                className="h-14 w-14 shrink-0 rounded-xl bg-white/20 object-cover"
              />
            ) : (
              <div className="h-14 w-14 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                <GraduationCap className="h-8 w-8" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-balance text-xl font-bold leading-tight lg:text-2xl">{tenantInfo.schoolName}</h1>
              {tenantInfo.caption && <p className="text-sm text-white/80 mt-1">{tenantInfo.caption}</p>}
            </div>
          </motion.div>

          {/* Main Content */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="space-y-6 py-8 lg:py-0"
          >
            <div className="space-y-4">
              <h2 className="text-3xl lg:text-4xl font-bold leading-tight">
                {welcomeFirst}
                {welcomeSecond ? (
                  <>
                    <br />
                    {welcomeSecond}
                  </>
                ) : null}
              </h2>
              <p className="text-lg text-white/80 max-w-md">
                Access your courses, grades, schedules, and connect with teachers and classmates all in one place.
              </p>
            </div>
          </motion.div>

          {/* Contact Information */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="space-y-3"
          >
            <div className="flex items-center gap-3 text-sm text-white/80">
              <MapPin className="h-4 w-4 flex-shrink-0" />
              <span>
                {tenantInfo.contactAddress.street}, {tenantInfo.contactAddress.city}, {tenantInfo.contactAddress.state}{" "}
                - {tenantInfo.contactAddress.zip}
              </span>
            </div>
            <div className="flex items-center gap-3 text-sm text-white/80">
              <Phone className="h-4 w-4 flex-shrink-0" />
              <span>{tenantInfo.contactPhone}</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-white/80">
              <Mail className="h-4 w-4 flex-shrink-0" />
              <span>{tenantInfo.contactEmail}</span>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Right Panel - Login Section */}
      <div className="flex w-full min-w-0 flex-col bg-background lg:w-1/2">
        <div className="flex items-center justify-end gap-2 p-6">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>

        <div className="flex flex-1 items-center justify-center px-6 py-12">
          <div className="w-full max-w-sm">
            <AnimatePresence mode="wait">
              {!showLogin ? (
                // Welcome Screen with Login Button
                <motion.div
                  key="welcome"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="w-full space-y-8 text-center"
                >
                  {/* Mobile Logo */}
                  <div className="flex w-full flex-col items-center gap-3 lg:hidden">
                    {tenantInfo.logo ? (
                      <Image
                        src={tenantInfo.logo || "/placeholder.svg"}
                        alt={tenantInfo.schoolName}
                        width={64}
                        height={64}
                        className="h-16 w-16 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="h-16 w-16 rounded-xl gradient-primary flex items-center justify-center">
                        <GraduationCap className="h-8 w-8 text-white" />
                      </div>
                    )}
                    <h2 className="mx-auto max-w-[17rem] text-center text-lg font-semibold leading-tight text-foreground">
                      {tenantInfo.schoolName}
                    </h2>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-2xl font-semibold text-foreground">{t("readyTitle")}</h3>
                    <p className="text-balance text-muted-foreground">{t("readyDescription")}</p>
                  </div>

                  <Button
                    onClick={() => setShowLogin(true)}
                    className="w-full h-12 text-base font-medium gradient-primary text-white hover:opacity-90 transition-opacity"
                  >
                    {t("signInToPortal")}
                    <ArrowRight className="ms-2 h-5 w-5 rtl:rotate-180" />
                  </Button>

                  <p className="text-sm text-muted-foreground">
                    {t("noAccount")}{" "}
                    <a href="#" className="font-medium text-primary hover:text-primary/80 transition-colors">
                      {t("contactAdmin")}
                    </a>
                  </p>
                </motion.div>
              ) : (
                // Login Form
                <motion.div
                  key="login"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="space-y-8"
                >
                  <div className="space-y-2 text-center">
                    <button
                      onClick={() => setShowLogin(false)}
                      className="text-sm text-muted-foreground hover:text-foreground transition-colors mb-4 inline-flex items-center gap-1"
                    >
                      <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
                      {tCommon("back")}
                    </button>
                    <h2 className="text-2xl font-semibold tracking-tight text-foreground">{t("signInToAccount")}</h2>
                    <p className="text-sm text-muted-foreground">
                      {t("enterCredentials", { school: tenantInfo.schoolName })}
                    </p>
                  </div>

                  <LoginForm ref={loginFormRef} />

                  <p className="text-center text-sm text-muted-foreground">
                    {"Forgot your password? "}
                    <button
                      type="button"
                      onClick={() => loginFormRef.current?.openForgotPassword()}
                      className="font-medium text-primary hover:text-primary/80 transition-colors"
                    >
                      Reset it here
                    </button>
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="p-6 text-center text-xs text-muted-foreground">
          {t("poweredBy")} <span className="font-medium text-foreground">EduX</span>
        </div>
      </div>
    </div>
  )
}
