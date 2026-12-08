import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"

/** GET /api/auth/tenant — school brand for the signed-in tenant user */
export async function GET(req: NextRequest) {
  const TenantController = (await import("@backend/modules/tenants/tenant.controller.js")).default
  return invokeBackendController(TenantController, "getSessionTenant", req)
}
