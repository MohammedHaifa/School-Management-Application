import { Suspense } from "react"
import { StaffWizardPage } from "@/components/teachers/staff-wizard-page"

export default function CreateStaffPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading staff form…</p>}>
      <StaffWizardPage />
    </Suspense>
  )
}
