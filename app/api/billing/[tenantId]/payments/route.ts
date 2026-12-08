import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function POST(req: NextRequest, { params }: { params: Promise<{ tenantId: string }> }) {
  await Guard.action(req, "tenants:write")
  const resolved = await params
  const Controller = (await import("@/lib/backend/modules/billing/billing.controller.js")).default
  return invokeBackendController(Controller, "recordPayment", req, resolved)
}
