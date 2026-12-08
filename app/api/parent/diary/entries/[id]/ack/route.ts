import { NextRequest, NextResponse } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"
import { Guard } from "@/lib/backend/rbac/guards.js"

/** Parent: mark Seen and/or Done on a published diary entry */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await Guard.action(req, "parent-portal:access")
  try {
    const { id } = await params
    const Controller = (await import("@backend/modules/diary/diary.controller.js")).default
    return invokeBackendController(Controller, "parentAcknowledge", req, { id })
  } catch (e) {
    return NextResponse.json({ status: "fail", message: String(e) }, { status: 500 })
  }
}
