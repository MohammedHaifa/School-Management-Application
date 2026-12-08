import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const CertificatesController = (await import("@backend/modules/certificates/certificates.controller.js")).default
  return invokeBackendController(CertificatesController, "getById", req, params, { permission: "settings:read" })
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const CertificatesController = (await import("@backend/modules/certificates/certificates.controller.js")).default
  return invokeBackendController(CertificatesController, "update", req, params, { permission: "settings:write" })
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const CertificatesController = (await import("@backend/modules/certificates/certificates.controller.js")).default
  return invokeBackendController(CertificatesController, "remove", req, params, { permission: "settings:write" })
}
