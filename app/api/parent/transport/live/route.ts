import { NextRequest, NextResponse } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { transportLiveDisabledResponse } from "@/lib/transport/live-http"

export async function GET(req: NextRequest) {
  const disabled = transportLiveDisabledResponse()
  if (disabled) return disabled
  await Guard.action(req, "parent-portal:access")
  try {
    const ParentsController = (
      await import("@backend/modules/parents/parents.controller.js")
    ).default
    return invokeBackendController(ParentsController, "getChildTransportLive", req)
  } catch (e) {
    return NextResponse.json({ status: "fail", message: String(e) }, { status: 500 })
  }
}
