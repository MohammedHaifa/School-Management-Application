import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function GET(req: NextRequest) {
  await Guard.action(req, "milestones:read")
  const Controller = (await import("@backend/modules/milestones/milestones.controller.js")).default
  return invokeBackendController(Controller, "listMilestones", req)
}

export async function POST(req: NextRequest) {
  await Guard.action(req, "milestones:write")
  const Controller = (await import("@backend/modules/milestones/milestones.controller.js")).default
  return invokeBackendController(Controller, "upsertMilestone", req)
}
