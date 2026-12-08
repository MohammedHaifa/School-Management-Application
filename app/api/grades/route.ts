import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"

export async function GET(req: NextRequest) {
  const Ctrl = (await import("@backend/modules/grades/grades.controller.js")).default
  return invokeBackendController(Ctrl, "getGrades", req, undefined, {
    permission: "grades:read",
  })
}

export async function POST(req: NextRequest) {
  const Ctrl = (await import("@backend/modules/grades/grades.controller.js")).default
  return invokeBackendController(Ctrl, "createGrade", req, undefined, {
    permission: "grades:write",
  })
}
