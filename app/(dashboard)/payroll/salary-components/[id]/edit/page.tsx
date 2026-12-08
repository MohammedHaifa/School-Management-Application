"use client"

import { use } from "react"
import { SalaryComponentForm } from "@/components/payroll/salary-component-form"

export default function EditSalaryComponentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  return <SalaryComponentForm componentId={id} />
}
