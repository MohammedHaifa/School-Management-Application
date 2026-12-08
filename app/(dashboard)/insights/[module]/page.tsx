"use client"

import { useParams } from "next/navigation"
import { ModuleDashboard } from "@/components/dashboard/module-dashboard"

export default function ModuleInsightsPage() {
  const { module } = useParams<{ module: string }>()
  return <ModuleDashboard key={module} module={module} />
}
