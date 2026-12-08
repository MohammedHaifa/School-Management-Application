import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await Guard.anyAction(req, ["pocket-money:deposit", "pocket-money:disburse"])
  const resolvedParams = await params
  const PocketMoneyController = (await import("@backend/modules/pocket-money/pocket-money.controller.js")).default
  return invokeBackendController(PocketMoneyController, "voidEntry", req, resolvedParams)
}
