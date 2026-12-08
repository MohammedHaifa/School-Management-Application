import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function POST(req: NextRequest) {
  await Guard.action(req, "pocket-money:disburse")
  const PocketMoneyController = (await import("@backend/modules/pocket-money/pocket-money.controller.js")).default
  return invokeBackendController(PocketMoneyController, "createDisbursement", req)
}
