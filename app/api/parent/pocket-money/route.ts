import { NextRequest, NextResponse } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function GET(req: NextRequest) {
  await Guard.action(req, "parent-portal:access")
  try {
    const PocketMoneyController = (await import("@backend/modules/pocket-money/pocket-money.controller.js")).default
    return invokeBackendController(PocketMoneyController, "getMyChildren", req)
  } catch (error) {
    return NextResponse.json({ status: "fail", message: String(error) }, { status: 500 })
  }
}
