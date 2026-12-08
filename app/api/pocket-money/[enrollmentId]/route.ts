import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ enrollmentId: string }> },
) {
  await Guard.action(req, "pocket-money:read")
  const resolvedParams = await params
  const PocketMoneyController = (await import("@backend/modules/pocket-money/pocket-money.controller.js")).default
  return invokeBackendController(PocketMoneyController, "getWallet", req, resolvedParams)
}
