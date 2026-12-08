import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function GET(req: NextRequest) {
  await Guard.action(req, "tenants:read")
  const CorporateController = (await import("@backend/modules/corporates/corporate.controller.js")).default
  return invokeBackendController(CorporateController, "list", req)
}

export async function POST(req: NextRequest) {
  await Guard.action(req, "tenants:write")
  const CorporateController = (await import("@backend/modules/corporates/corporate.controller.js")).default
  return invokeBackendController(CorporateController, "create", req)
}
