import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ gradeId: string }> }
) {
  await Guard.action(req, "tenants:write")
  const Controller = (await import("@backend/modules/platform-syllabus/platform-syllabus.controller.js")).default
  return invokeBackendController(Controller, "createSubject", req, params)
}
