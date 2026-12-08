import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"

export async function POST(req: NextRequest) {
  const PushController = (await import("@backend/modules/communication/push.controller.js")).default
  return invokeBackendController(PushController, "subscribe", req)
}

export async function DELETE(req: NextRequest) {
  const PushController = (await import("@backend/modules/communication/push.controller.js")).default
  return invokeBackendController(PushController, "unsubscribe", req)
}
