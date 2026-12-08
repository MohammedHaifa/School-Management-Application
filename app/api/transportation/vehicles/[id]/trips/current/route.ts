import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { transportLiveDisabledResponse } from "@/lib/transport/live-http"

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const disabled = transportLiveDisabledResponse()
  if (disabled) return disabled
  await Guard.action(req, "transport:read")
  const resolvedParams = await params
  const Controller = (await import("@/lib/backend/modules/transportation/transportation.controller.js")).default
  return invokeBackendController(Controller, "getCurrentTrip", req, resolvedParams)
}
