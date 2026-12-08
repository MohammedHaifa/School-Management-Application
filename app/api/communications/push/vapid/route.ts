import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"

export async function GET(req: NextRequest) {
  const PushController = (await import("@backend/modules/communication/push.controller.js")).default
  return invokeBackendController(PushController, "getVapidKey", req)
}
