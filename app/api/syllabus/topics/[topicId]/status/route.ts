import { NextRequest } from "next/server"
import { invokeBackendController } from "@/lib/api/server-adapter"

/** Teachers with syllabus:progress (or write) can update status. */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ topicId: string }> }
) {
  const { topicId } = await params
  const Controller = (await import("@backend/modules/syllabus/syllabus.controller.js")).default
  return invokeBackendController(Controller, "updateTopicStatus", req, { topicId }, {
    permission: ["syllabus:progress", "syllabus:write"],
  })
}
