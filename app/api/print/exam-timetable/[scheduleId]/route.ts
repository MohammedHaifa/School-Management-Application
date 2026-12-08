import { NextRequest } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { pdfResponse, printError, tenantUser } from "@/lib/backend/modules/print/pdf-http.js"
import { loadPrintContext } from "@/lib/backend/modules/print/pdf-document.js"
import { buildExamTimetablePdf } from "@/lib/backend/modules/print/pdf-academic.js"
import ExamService from "@/lib/backend/modules/exams/exam.service.js"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ scheduleId: string }> },
) {
  try {
    await Guard.action(req, "exam-schedules:read")
    const { tenantId } = await tenantUser(req)
    const { scheduleId } = await params
    const [ctx, schedule] = await Promise.all([
      loadPrintContext(tenantId),
      ExamService.getScheduleById(scheduleId, tenantId),
    ])
    if (!ctx) return printError(Object.assign(new Error("Institute not found."), { statusCode: 404 }))
    const bytes = await buildExamTimetablePdf({
      school: ctx.school,
      letterhead: ctx.letterhead,
      schedule,
    })
    return pdfResponse(bytes, `exam-timetable-${(schedule.name || scheduleId).replace(/[^\w.-]+/g, "-")}.pdf`)
  } catch (error) {
    return printError(error)
  }
}
