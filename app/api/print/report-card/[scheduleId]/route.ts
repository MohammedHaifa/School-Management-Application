import { NextRequest } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { pdfResponse, printError, tenantUser } from "@/lib/backend/modules/print/pdf-http.js"
import { loadPrintContext } from "@/lib/backend/modules/print/pdf-document.js"
import { buildSectionResultsPdf } from "@/lib/backend/modules/print/pdf-academic.js"
import ExamService from "@/lib/backend/modules/exams/exam.service.js"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ scheduleId: string }> },
) {
  try {
    await Guard.action(req, "results:read")
    const { tenantId } = await tenantUser(req)
    const { scheduleId } = await params
    const [ctx, payload] = await Promise.all([
      loadPrintContext(tenantId),
      ExamService.getScheduleResults(scheduleId, tenantId),
    ])
    if (!ctx) return printError(Object.assign(new Error("Institute not found."), { statusCode: 404 }))
    const bytes = await buildSectionResultsPdf({
      school: ctx.school,
      letterhead: ctx.letterhead,
      payload: {
        ...payload,
        examName: payload.schedule?.examName || payload.schedule?.name,
      },
    })
    return pdfResponse(bytes, `results-${(payload.schedule?.name || scheduleId).replace(/[^\w.-]+/g, "-")}.pdf`)
  } catch (error) {
    return printError(error)
  }
}
