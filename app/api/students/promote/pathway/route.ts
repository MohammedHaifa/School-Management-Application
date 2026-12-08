import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function GET(req: NextRequest) {
  await Guard.action(req, "students:promote")
  const ctrl = (await import("@backend/modules/promotion/promotion.controller.js")).default
  return invokeBackendController(ctrl, "getPathway", req)
}

export async function PUT(req: NextRequest) {
  await Guard.action(req, "students:promote")
  const ctrl = (await import("@backend/modules/promotion/promotion.controller.js")).default
  return invokeBackendController(ctrl, "savePathway", req)
}
