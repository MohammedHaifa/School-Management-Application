"use client"

import { use } from "react"
import { CompensationFormPage } from "@/components/payroll/compensation-form-page"

export default function ManageCompensationPage({
  params,
}: {
  params: Promise<{ employeeId: string }>
}) {
  const { employeeId } = use(params)
  return <CompensationFormPage employeeId={employeeId} />
}
