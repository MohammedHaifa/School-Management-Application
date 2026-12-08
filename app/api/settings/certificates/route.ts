import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"

export async function GET(req: NextRequest) {
  const CertificatesController = (await import("@backend/modules/certificates/certificates.controller.js")).default
  return invokeBackendController(CertificatesController, "list", req, {}, { permission: "settings:read" })
}

export async function POST(req: NextRequest) {
  const CertificatesController = (await import("@backend/modules/certificates/certificates.controller.js")).default
  return invokeBackendController(CertificatesController, "create", req, {}, { permission: "settings:write" })
}
