import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; tenantId: string }> },
) {
  await Guard.action(req, "tenants:write")
  const CorporateController = (await import("@backend/modules/corporates/corporate.controller.js")).default
  return invokeBackendController(CorporateController, "unlinkCampus", req, params)
}
