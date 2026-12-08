import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ subjectId: string }> }
) {
  await Guard.action(req, "tenants:read")
  const Controller = (await import("@backend/modules/platform-syllabus/platform-syllabus.controller.js")).default
  return invokeBackendController(Controller, "getSubject", req, params)
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ subjectId: string }> }
) {
  await Guard.action(req, "tenants:write")
  const Controller = (await import("@backend/modules/platform-syllabus/platform-syllabus.controller.js")).default
  return invokeBackendController(Controller, "updateSubject", req, params)
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ subjectId: string }> }
) {
  await Guard.action(req, "tenants:write")
  const Controller = (await import("@backend/modules/platform-syllabus/platform-syllabus.controller.js")).default
  return invokeBackendController(Controller, "removeSubject", req, params)
}
