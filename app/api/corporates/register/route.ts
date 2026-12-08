import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"

export async function POST(req: NextRequest) {
  const CorporateController = (await import("@backend/modules/corporates/corporate.controller.js")).default
  return invokeBackendController(CorporateController, "register", req)
}
