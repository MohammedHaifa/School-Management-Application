import { NextRequest, NextResponse } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function GET(req: NextRequest) {
  await Guard.action(req, "parent-portal:access")
  try {
    const Controller = (await import("@backend/modules/milestones/milestones.controller.js")).default
    return invokeBackendController(Controller, "getParentThisWeek", req)
  } catch (e) {
    return NextResponse.json({ status: "fail", message: String(e) }, { status: 500 })
  }
}
