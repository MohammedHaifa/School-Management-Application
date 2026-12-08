import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"

export async function GET(req: NextRequest) {
  const Ctrl = (await import("@backend/modules/courses/courses.controller.js")).default
  return invokeBackendController(Ctrl, "getPublishedCurricula", req, undefined, {
    permission: "courses:read",
  })
}
