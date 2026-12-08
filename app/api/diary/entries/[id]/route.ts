import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await Guard.action(req, "diary:read")
  const { id } = await params
  const Controller = (await import("@backend/modules/diary/diary.controller.js")).default
  return invokeBackendController(Controller, "getEntry", req, { id })
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await Guard.action(req, "diary:write")
  const { id } = await params
  const Controller = (await import("@backend/modules/diary/diary.controller.js")).default
  return invokeBackendController(Controller, "updateEntry", req, { id })
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await Guard.action(req, "diary:write")
  const { id } = await params
  const Controller = (await import("@backend/modules/diary/diary.controller.js")).default
  return invokeBackendController(Controller, "deleteEntry", req, { id })
}
