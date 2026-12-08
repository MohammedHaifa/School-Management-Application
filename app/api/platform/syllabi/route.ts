import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function GET(req: NextRequest) {
  await Guard.action(req, "tenants:read")
  const Controller = (await import("@backend/modules/platform-syllabus/platform-syllabus.controller.js")).default
  return invokeBackendController(Controller, "list", req)
}

export async function POST(req: NextRequest) {
  await Guard.action(req, "tenants:write")
  const Controller = (await import("@backend/modules/platform-syllabus/platform-syllabus.controller.js")).default
  return invokeBackendController(Controller, "create", req)
}
