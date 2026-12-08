import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { transportRoutesDisabledResponse } from "@/lib/transport/routes-http"

export async function GET(req: NextRequest) {
  const disabled = transportRoutesDisabledResponse()
  if (disabled) return disabled
  await Guard.action(req, "transport:read")
  const Controller = (await import("@/lib/backend/modules/transportation/transportation.controller.js")).default
  return invokeBackendController(Controller, "getAllRoutes", req)
}

export async function POST(req: NextRequest) {
  const disabled = transportRoutesDisabledResponse()
  if (disabled) return disabled
  await Guard.action(req, "transport:write")
  const Controller = (await import("@/lib/backend/modules/transportation/transportation.controller.js")).default
  return invokeBackendController(Controller, "createRoute", req)
}
