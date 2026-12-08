import type { Metadata } from "next"
import { RedirectIfAuthenticated } from "@/components/auth/redirect-if-authenticated"
import { CompanyLoginView } from "@/components/auth/company-login-view"

export const metadata: Metadata = {
  title: "Sign In - Company Portal",
  description: "Sign in to the EduX Company Portal",
}

export default function CompanyLoginPage() {
  return (
    <RedirectIfAuthenticated>
      <CompanyLoginView />
    </RedirectIfAuthenticated>
  )
}
