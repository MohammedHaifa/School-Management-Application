import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ topicId: string }> }
) {
  await Guard.action(req, "syllabus:write")
  const { topicId } = await params
  const Controller = (await import("@backend/modules/syllabus/syllabus.controller.js")).default
  return invokeBackendController(Controller, "updateTopic", req, { topicId })
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ topicId: string }> }
) {
  await Guard.action(req, "syllabus:write")
  const { topicId } = await params
  const Controller = (await import("@backend/modules/syllabus/syllabus.controller.js")).default
  return invokeBackendController(Controller, "deleteTopic", req, { topicId })
}
