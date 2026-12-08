import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function GET(req: NextRequest) {
  await Guard.action(req, "settings:read")
  const Controller = (await import("@/lib/backend/modules/billing/billing.controller.js")).default
  return invokeBackendController(Controller, "getOwnPlanUsage", req)
}
