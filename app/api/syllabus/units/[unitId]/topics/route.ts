import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ unitId: string }> }
) {
  await Guard.action(req, "syllabus:write")
  const { unitId } = await params
  const Controller = (await import("@backend/modules/syllabus/syllabus.controller.js")).default
  return invokeBackendController(Controller, "addTopic", req, { unitId })
}
