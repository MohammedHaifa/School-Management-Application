import { NextRequest } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { pdfResponse, printError, tenantUser } from "@/lib/backend/modules/print/pdf-http.js"
import { loadPrintContext } from "@/lib/backend/modules/print/pdf-document.js"
import { buildStudentReportCardPdf } from "@/lib/backend/modules/print/pdf-academic.js"
import ParentsService from "@/lib/backend/modules/parents/parents.service.js"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ studentId: string }> },
) {
  try {
    await Guard.action(req, "parent-portal:access")
    const { userId, tenantId } = await tenantUser(req)
    const { studentId } = await params
    const examId = req.nextUrl.searchParams.get("examId") || undefined
    const [ctx, exams] = await Promise.all([
      loadPrintContext(tenantId),
      ParentsService.getMyChildrenResults(userId, tenantId, { examId: examId || null }),
    ])
    if (!ctx) return printError(Object.assign(new Error("Institute not found."), { statusCode: 404 }))

    let exam = examId ? (exams || []).find((row: { examId: string }) => row.examId === examId) : null
    if (!exam) exam = (exams || []).find((row: { children?: { studentId: string }[] }) =>
      row.children?.some((c) => c.studentId === studentId),
    )
    const child = exam?.children?.find((c: { studentId: string }) => c.studentId === studentId)
    if (!child) {
      return printError(Object.assign(new Error("Result not found for this student."), { statusCode: 404 }))
    }

    const bytes = await buildStudentReportCardPdf({
      school: ctx.school,
      letterhead: ctx.letterhead,
      examName: exam.examName,
      child,
    })
    return pdfResponse(bytes, `report-card-${(child.studentName || studentId).replace(/[^\w.-]+/g, "-")}.pdf`)
  } catch (error) {
    return printError(error)
  }
}
