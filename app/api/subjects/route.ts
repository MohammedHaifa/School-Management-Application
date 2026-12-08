import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"

export async function GET(req: NextRequest) {
  const SubjectController = (await import("@backend/modules/subjects/subjects.controller.js")).default
  const params = Object.fromEntries(req.nextUrl.searchParams)
  if (params.courseId) {
    return invokeBackendController(SubjectController, "getSubjectsByCourse", req, params, {
      permission: "subjects:read",
    })
  }
  return invokeBackendController(SubjectController, "getSubjects", req, undefined, {
    permission: "subjects:read",
  })
}

export async function POST(req: NextRequest) {
  const SubjectController = (await import("@backend/modules/subjects/subjects.controller.js")).default
  return invokeBackendController(SubjectController, "createSubject", req, undefined, {
    permission: "subjects:write",
  })
}
