import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"

export async function GET(req: NextRequest) {
  const Ctrl = (await import("@backend/modules/sections/sections.controller.js")).default
  return invokeBackendController(Ctrl, "getSections", req, undefined, {
    permission: "sections:read",
  })
}

export async function POST(req: NextRequest) {
  const Ctrl = (await import("@backend/modules/sections/sections.controller.js")).default
  return invokeBackendController(Ctrl, "createSection", req, undefined, {
    permission: "sections:write",
  })
}
