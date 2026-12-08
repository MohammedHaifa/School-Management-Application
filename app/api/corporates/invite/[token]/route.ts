import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const CorporateController = (await import("@backend/modules/corporates/corporate.controller.js")).default
  return invokeBackendController(CorporateController, "validateInvite", req, params)
}
