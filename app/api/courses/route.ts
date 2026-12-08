import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"

export async function GET(req: NextRequest) {
  const Ctrl = (await import("@backend/modules/courses/courses.controller.js")).default
  return invokeBackendController(Ctrl, "getAllCourses", req, undefined, {
    permission: "courses:read",
  })
}

export async function POST(req: NextRequest) {
  const Ctrl = (await import("@backend/modules/courses/courses.controller.js")).default
  return invokeBackendController(Ctrl, "createCourse", req, undefined, {
    permission: "courses:write",
  })
}
