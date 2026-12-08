import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { transportRoutesDisabledResponse } from "@/lib/transport/routes-http"

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const disabled = transportRoutesDisabledResponse()
  if (disabled) return disabled
  await Guard.action(req, "transport:read")
  const resolvedParams = await params
  const Controller = (await import("@/lib/backend/modules/transportation/transportation.controller.js")).default
  return invokeBackendController(Controller, "suggestNextStops", req, resolvedParams)
}
