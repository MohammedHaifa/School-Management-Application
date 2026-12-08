import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await Guard.action(req, "milestones:read")
  const { id } = await params
  const Controller = (await import("@backend/modules/milestones/milestones.controller.js")).default
  return invokeBackendController(Controller, "getMilestone", req, { id })
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await Guard.action(req, "milestones:write")
  const { id } = await params
  const Controller = (await import("@backend/modules/milestones/milestones.controller.js")).default
  return invokeBackendController(Controller, "updateMilestone", req, { id })
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await Guard.action(req, "milestones:write")
  const { id } = await params
  const Controller = (await import("@backend/modules/milestones/milestones.controller.js")).default
  return invokeBackendController(Controller, "deleteMilestone", req, { id })
}
