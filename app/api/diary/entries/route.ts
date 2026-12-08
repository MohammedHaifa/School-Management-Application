import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function GET(req: NextRequest) {
  await Guard.action(req, "diary:read")
  const Controller = (await import("@backend/modules/diary/diary.controller.js")).default
  return invokeBackendController(Controller, "listEntries", req)
}

export async function POST(req: NextRequest) {
  await Guard.action(req, "diary:write")
  const Controller = (await import("@backend/modules/diary/diary.controller.js")).default
  return invokeBackendController(Controller, "createEntry", req)
}
