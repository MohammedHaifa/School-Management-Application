import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"

// Public school finder for the EduX phone app and /open link.
// Returns school name, logo, and host only.

async function lookup(req: NextRequest) {
  const TenantController = (await import("@backend/modules/tenants/tenant.controller.js")).default
  return invokeBackendController(TenantController, "findPublicSchoolHost", req)
}

export function GET(req: NextRequest) {
  return lookup(req)
}

export function POST(req: NextRequest) {
  return lookup(req)
}
