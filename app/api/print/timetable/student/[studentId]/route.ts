import { NextRequest } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { pdfResponse, printError, tenantUser } from "@/lib/backend/modules/print/pdf-http.js"
import { loadPrintContext } from "@/lib/backend/modules/print/pdf-document.js"
import { buildClassTimetablePdf } from "@/lib/backend/modules/print/pdf-academic.js"
import ParentsService from "@/lib/backend/modules/parents/parents.service.js"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ studentId: string }> },
) {
  try {
    await Guard.action(req, "parent-portal:access")
    const { userId, tenantId } = await tenantUser(req)
    const { studentId } = await params
    const [ctx, children] = await Promise.all([
      loadPrintContext(tenantId),
      ParentsService.getMyChildrenTimetable(userId, tenantId),
    ])
    if (!ctx) return printError(Object.assign(new Error("Institute not found."), { statusCode: 404 }))
    const child = (children || []).find((row: { studentId: string }) => row.studentId === studentId)
    if (!child) return printError(Object.assign(new Error("Timetable not found for this student."), { statusCode: 404 }))

    const bytes = await buildClassTimetablePdf({
      school: ctx.school,
      letterhead: ctx.letterhead,
      sectionName: [child.gradeName, child.sectionName, child.studentName].filter(Boolean).join(" · "),
      academicYearName: child.academicYearName,
      periods: child.periods,
      entries: child.entries,
    })
    return pdfResponse(bytes, `timetable-${(child.studentName || studentId).replace(/[^\w.-]+/g, "-")}.pdf`)
  } catch (error) {
    return printError(error)
  }
}
