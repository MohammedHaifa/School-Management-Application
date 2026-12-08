import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function GET(req: NextRequest) {
  await Guard.action(req, "syllabus:read")
  const Controller = (await import("@backend/modules/syllabus/syllabus.controller.js")).default
  return invokeBackendController(Controller, "listPlans", req)
}

export async function POST(req: NextRequest) {
  await Guard.action(req, "syllabus:write")
  const Controller = (await import("@backend/modules/syllabus/syllabus.controller.js")).default
  return invokeBackendController(Controller, "createPlan", req)
}
