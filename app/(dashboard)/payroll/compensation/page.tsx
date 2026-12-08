"use client"

import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Users, Wallet } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { DynamicDataTable } from "@/components/shared/dynamic-data-table"
import { Button } from "@/components/ui/button"

import { teachersApi } from "@/lib/api/teachers"
import type { Teacher } from "@/lib/api/teachers"
import { listEmployeeCompensations } from "@/lib/api/payroll"
import { useQuery } from "@tanstack/react-query"

function readMoney(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0
  if (typeof value === "string") {
    const n = Number(value.replace(/,/g, "").replace(/[^\d.-]/g, ""))
    return Number.isFinite(n) ? n : 0
  }
  if (value && typeof value === "object" && "toNumber" in value && typeof value.toNumber === "function") {
    const n = value.toNumber()
    return Number.isFinite(n) ? n : 0
  }
  return 0
}

export default function CompensationPage() {
  const router = useRouter()

  const { data: teachersData, isLoading: teachersLoading } = useQuery({
    queryKey: ["teachers"],
    queryFn: async () => {
      const response = await teachersApi.getAll()
      return response.data.rows
    },
  })

  const teachers: Teacher[] = teachersData || []

  const { data: compensationsData } = useQuery({
    queryKey: ["employee-compensations"],
    queryFn: listEmployeeCompensations,
    refetchOnMount: "always",
  })

  const compensations: {
    employeeId?: string
    totalAmount?: number
    totalCompensation?: number
    earningsTotal?: number
    deductionsTotal?: number
    components?: Array<{ value?: number; type?: string; salaryComponent?: { type?: string } }>
  }[] = compensationsData?.data || compensationsData || []

  const compensationMap = new Map<string, { salary: number; deductions: number }>()
  compensations.forEach((comp) => {
    if (!comp.employeeId) return
    let earnings = readMoney(comp.earningsTotal)
    let deductions = readMoney(comp.deductionsTotal)
    let componentEarnings = 0
    let componentDeductions = 0
    for (const row of comp.components || []) {
      const value = readMoney(row.value)
      const type = row.salaryComponent?.type || row.type || ""
      if (String(type).toUpperCase().includes("DEDUCT")) componentDeductions += value
      else componentEarnings += value
    }
    if (earnings === 0 && deductions === 0 && (componentEarnings > 0 || componentDeductions > 0)) {
      earnings = componentEarnings
      deductions = componentDeductions
    } else if (earnings === 0 && deductions === 0) {
      const stored = readMoney(comp.totalAmount ?? comp.totalCompensation)
      if (stored > 0) earnings = stored
    }
    compensationMap.set(comp.employeeId, { salary: earnings, deductions })
  })

  const defaultColumns = [
    { field: "employeeCode", headerName: "Employee ID" },
    { field: "fullName", headerName: "Name" },
    { field: "email", headerName: "Email" },
    { field: "phone", headerName: "Phone" },
    { field: "salary", headerName: "Salary (₹)" },
    { field: "deductions", headerName: "Deductions (₹)" },
  ]

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <PageHeader
        title="Employee Compensation"
        description="Manage salary structures and compensation for employees"
      />

      <DynamicDataTable
        data={teachers}
        apiColumns={defaultColumns}
        isLoading={teachersLoading}
        idField="id"
        renderCell={({ row, field }: { row: Teacher; field: string; value: unknown }) => {
          if (field === "fullName") {
            return (
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-primary/10">
                  <Users className="h-4 w-4 text-primary" />
                </div>
                <span className="font-medium">{row.fullName}</span>
              </div>
            )
          }

          if (field === "email") {
            return <span className="text-sm text-muted-foreground">{row.email || "—"}</span>
          }

          if (field === "phone") {
            return <span className="text-sm text-muted-foreground">{row.phone || "—"}</span>
          }

          if (field === "employeeCode") {
            return <span className="text-sm text-muted-foreground">{row.employeeCode || "—"}</span>
          }

          if (field === "salary") {
            const packageTotals = compensationMap.get(row.id)
            if (packageTotals) {
              return (
                <span className="font-semibold text-green-600">
                  ₹{packageTotals.salary.toLocaleString("en-IN")}
                </span>
              )
            }
            return <span className="text-sm text-muted-foreground">—</span>
          }

          if (field === "deductions") {
            const packageTotals = compensationMap.get(row.id)
            if (packageTotals) {
              return (
                <span className="font-medium text-red-600">
                  ₹{packageTotals.deductions.toLocaleString("en-IN")}
                </span>
              )
            }
            return <span className="text-sm text-muted-foreground">—</span>
          }

          return undefined
        }}
        renderActions={(row: Teacher) => (
          <Button variant="outline" size="sm" onClick={() => router.push(`/payroll/compensation/${row.id}`)}>
            <Wallet className="mr-2 h-4 w-4" />
            {compensationMap.has(row.id) ? "Edit salary" : "Add salary"}
          </Button>
        )}
      />
    </motion.div>
  )
}
