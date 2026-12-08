import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"

export async function GET(req: NextRequest) {
  const Ctrl = (await import("@backend/modules/academic-years/academicYear.controller.js")).default
  return invokeBackendController(Ctrl, "getAcademicYears", req, undefined, {
    permission: "academic-years:read",
  })
}

export async function POST(req: NextRequest) {
  const Ctrl = (await import("@backend/modules/academic-years/academicYear.controller.js")).default
  return invokeBackendController(Ctrl, "createAcademicYear", req, undefined, {
    permission: "academic-years:write",
  })
}
