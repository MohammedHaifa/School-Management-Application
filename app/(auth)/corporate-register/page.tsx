"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { motion } from "framer-motion"
import { Building2, Eye, EyeOff, Loader2, Lock, Mail, Phone, User } from "lucide-react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { toast } from "@/components/ui/sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { corporatesApi } from "@/lib/api/corporates"
import { config, getSignInPath } from "@/lib/config"
import { zPassword } from "@/lib/form-validation"

const RegisterSchema = z
  .object({
    password: zPassword,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })

type RegisterFormValues = z.infer<typeof RegisterSchema>

export default function CorporateRegisterPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get("token")
  const schoolSignIn = !config.isCompanyHost

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const { data: inviteData, isLoading: isValidating, error: tokenError } = useQuery({
    queryKey: ["corporate-invite-token", token],
    queryFn: async () => {
      const response = await corporatesApi.validateInvite(token!)
      return response.data
    },
    enabled: Boolean(token),
    retry: false,
  })

  const registerMutation = useMutation({
    mutationFn: (data: { token: string; password: string }) => corporatesApi.register(data),
    onSuccess: (response) => {
      toast.success(response?.message || "Registration successful")
      if (schoolSignIn) setTimeout(() => router.push(getSignInPath()), 2000)
    },
    onError: (error: Error) => {
      toast.error(error.message || "Registration failed")
    },
  })

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(RegisterSchema),
    defaultValues: { password: "", confirmPassword: "" },
  })

  const onSubmit = (data: RegisterFormValues) => {
    if (!token) return
    registerMutation.mutate({ token, password: data.password })
  }

  if (!token) {
    return (
      <CenteredCard title="Invalid link" description="No registration token found." destructive />
    )
  }

  if (isValidating) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
            <CardTitle className="mt-4 text-xl">Verifying...</CardTitle>
          </CardHeader>
        </Card>
      </div>
    )
  }

  if (tokenError) {
    return (
      <CenteredCard
        title="Invalid or expired link"
        description={(tokenError as Error)?.message || "This link is not valid."}
        destructive
      />
    )
  }

  if (registerMutation.isSuccess) {
    const email = registerMutation.data?.data?.email
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-md">
          <Card>
            <CardHeader className="text-center">
              <CardTitle className="text-xl text-emerald-600">Password saved</CardTitle>
              <CardDescription>
                Sign in with {email || "your email"} on any linked school&apos;s login page.
              </CardDescription>
            </CardHeader>
            {schoolSignIn ? (
              <CardContent className="text-center">
                <Button asChild className="w-full">
                  <Link href={getSignInPath()}>Sign in now</Link>
                </Button>
              </CardContent>
            ) : null}
          </Card>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <Card>
          <CardHeader className="space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Building2 className="h-6 w-6 text-primary" />
            </div>
            <CardTitle className="text-xl">Welcome to EduX</CardTitle>
            <CardDescription>Set a password, then sign in on any linked school</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {inviteData ? (
              <div className="space-y-3 rounded-lg bg-muted p-4">
                {inviteData.corporateName ? (
                  <div className="flex items-center gap-3 text-sm">
                    <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="font-medium">{inviteData.corporateName}</span>
                  </div>
                ) : null}
                <div className="flex items-center gap-3 text-sm">
                  <User className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="font-medium">{inviteData.fullName}</span>
                </div>
                {inviteData.phone ? (
                  <div className="flex items-center gap-3 text-sm">
                    <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span>{inviteData.phone}</span>
                  </div>
                ) : null}
                {inviteData.email ? (
                  <div className="flex items-center gap-3 text-sm">
                    <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span>{inviteData.email}</span>
                  </div>
                ) : null}
              </div>
            ) : null}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Min 8 characters, include a letter and a number"
                    className="pl-10 pr-10"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password ? <p className="text-sm text-destructive">{errors.password.message}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Confirm your password"
                    className="pl-10 pr-10"
                    {...register("confirmPassword")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.confirmPassword ? (
                  <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>
                ) : null}
              </div>
              <Button type="submit" className="w-full" disabled={registerMutation.isPending}>
                {registerMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving password...
                  </>
                ) : (
                  "Set password and continue"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}

function CenteredCard({
  title,
  description,
  destructive = false,
}: {
  title: string
  description: string
  destructive?: boolean
}) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className={`text-xl ${destructive ? "text-destructive" : ""}`}>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
      </Card>
    </div>
  )
}
