import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await Guard.action(req, "tenants:read")
  const CorporateController = (await import("@backend/modules/corporates/corporate.controller.js")).default
  return invokeBackendController(CorporateController, "get", req, params)
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await Guard.action(req, "tenants:write")
  const CorporateController = (await import("@backend/modules/corporates/corporate.controller.js")).default
  return invokeBackendController(CorporateController, "update", req, params)
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await Guard.action(req, "tenants:write")
  const CorporateController = (await import("@backend/modules/corporates/corporate.controller.js")).default
  return invokeBackendController(CorporateController, "remove", req, params)
}
