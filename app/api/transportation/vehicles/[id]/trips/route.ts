import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { transportLiveDisabledResponse } from "@/lib/transport/live-http"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const disabled = transportLiveDisabledResponse()
  if (disabled) return disabled
  await Guard.anyAction(req, ["transport:write", "transport:trip"])
  const resolvedParams = await params
  const Controller = (await import("@/lib/backend/modules/transportation/transportation.controller.js")).default
  return invokeBackendController(Controller, "startTrip", req, resolvedParams)
}
