import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await Guard.action(req, "syllabus:write")
  const { id } = await params
  const Controller = (await import("@backend/modules/syllabus/syllabus.controller.js")).default
  return invokeBackendController(Controller, "addUnit", req, { planId: id })
}
