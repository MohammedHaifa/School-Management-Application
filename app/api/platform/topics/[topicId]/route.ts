import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ topicId: string }> }
) {
  await Guard.action(req, "tenants:write")
  const Controller = (await import("@backend/modules/platform-syllabus/platform-syllabus.controller.js")).default
  return invokeBackendController(Controller, "updateTopic", req, params)
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ topicId: string }> }
) {
  await Guard.action(req, "tenants:write")
  const Controller = (await import("@backend/modules/platform-syllabus/platform-syllabus.controller.js")).default
  return invokeBackendController(Controller, "removeTopic", req, params)
}
