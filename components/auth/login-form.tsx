"use client"

import { forwardRef, useImperativeHandle, useMemo, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { motion } from "framer-motion"
import { Eye, EyeOff, Loader2, UserRound, Lock } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useLogin } from "@/hooks/use-auth"
import { cn } from "@/lib/utils"
import { useTranslations } from "@/lib/i18n/use-translations"
import { ForgotPasswordDialog } from "./forgot-password-dialog"
import { ResetPasswordDialog } from "./reset-password-dialog"

function createLoginSchema(t: (key: string) => string) {
  return z.object({
    identifier: z
      .string()
      .trim()
      .min(3, t("errors.identifierRequired"))
      .refine((value) => {
        if (value.includes("@")) {
          return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
        }
        const digits = value.replace(/\D/g, "")
        return digits.length >= 8 && digits.length <= 15
      }, t("errors.identifierInvalid")),
    password: z.string().min(6, t("errors.passwordMin")),
  })
}

type LoginFormValues = {
  identifier: string
  password: string
}

interface LoginFormProps {
  className?: string
}

export interface LoginFormHandle {
  openForgotPassword: () => void
}

export const LoginForm = forwardRef<LoginFormHandle, LoginFormProps>(function LoginForm({ className }, ref) {
  const [showPassword, setShowPassword] = useState(false)
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false)
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false)
  const [resetPhone, setResetPhone] = useState("")

  useImperativeHandle(ref, () => ({
    openForgotPassword: () => setForgotPasswordOpen(true),
  }))

  const loginMutation = useLogin()
  const t = useTranslations("auth")
  const loginSchema = useMemo(() => createLoginSchema(t), [t])

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: "",
      password: "",
    },
  })

  const onSubmit = (data: LoginFormValues) => {
    loginMutation.mutate({
      identifier: data.identifier,
      email: data.identifier,
      password: data.password,
    })
  }

  const handleForgotPasswordSuccess = (phone: string) => {
    setResetPhone(phone)
    setForgotPasswordOpen(false)
    setResetPasswordOpen(true)
  }

  const handleResetPasswordSuccess = () => {
    setResetPasswordOpen(false)
    setResetPhone("")
  }

  return (
    <>
      <motion.form
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        onSubmit={handleSubmit(onSubmit)}
        className={cn("space-y-6", className)}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="identifier" className="text-sm font-medium text-foreground">
              {t("emailOrPhone")}
            </Label>
            <div className="relative">
              <UserRound className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="identifier"
                type="text"
                inputMode="email"
                autoComplete="username"
                placeholder={t("identifierPlaceholder")}
                className={cn(
                  "ps-10 h-11 bg-background/50 border-border/50 focus:border-primary transition-colors",
                  errors.identifier && "border-destructive focus:border-destructive",
                )}
                {...register("identifier")}
              />
            </div>
            {errors.identifier && (
              <motion.p
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-sm text-destructive"
              >
                {errors.identifier.message}
              </motion.p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-sm font-medium text-foreground">
                {t("password")}
              </Label>
              <button
                type="button"
                onClick={() => setForgotPasswordOpen(true)}
                className="text-sm font-medium text-primary hover:text-primary/80 transition-colors"
              >
                {t("forgotPassword")}
              </button>
            </div>
            <div className="relative">
              <Lock className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder={t("passwordPlaceholder")}
                className={cn(
                  "ps-10 pe-10 h-11 bg-background/50 border-border/50 focus:border-primary transition-colors",
                  errors.password && "border-destructive focus:border-destructive",
                )}
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <motion.p
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-sm text-destructive"
              >
                {errors.password.message}
              </motion.p>
            )}
          </div>
        </div>

        <Button
          type="submit"
          className="w-full h-11 font-medium gradient-primary text-primary-foreground hover:opacity-90 transition-opacity"
          disabled={loginMutation.isPending}
        >
          {loginMutation.isPending ? (
            <>
              <Loader2 className="me-2 h-4 w-4 animate-spin" />
              {t("signingIn")}
            </>
          ) : (
            t("signIn")
          )}
        </Button>
      </motion.form>

      <ForgotPasswordDialog
        open={forgotPasswordOpen}
        onOpenChange={setForgotPasswordOpen}
        onSuccess={handleForgotPasswordSuccess}
      />

      <ResetPasswordDialog
        open={resetPasswordOpen}
        onOpenChange={setResetPasswordOpen}
        phone={resetPhone}
        onSuccess={handleResetPasswordSuccess}
      />
    </>
  )
})
