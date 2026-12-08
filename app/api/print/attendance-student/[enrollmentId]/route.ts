import { NextRequest } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { pdfResponse, printError, tenantUser } from "@/lib/backend/modules/print/pdf-http.js"
import { loadPrintContext } from "@/lib/backend/modules/print/pdf-document.js"
import { buildStudentAttendancePdf } from "@/lib/backend/modules/print/pdf-academic.js"
import AttendanceService from "@/lib/backend/modules/attendance/attendance.service.js"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ enrollmentId: string }> },
) {
  try {
    await Guard.action(req, "attendance:read")
    const { tenantId } = await tenantUser(req)
    const { enrollmentId } = await params
    const month = Number(req.nextUrl.searchParams.get("month"))
    const year = Number(req.nextUrl.searchParams.get("year"))
    if (!month || !year) {
      return printError(Object.assign(new Error("month and year are required."), { statusCode: 400 }))
    }

    const [ctx, detail] = await Promise.all([
      loadPrintContext(tenantId),
      AttendanceService.getStudentAttendanceDetail(tenantId, enrollmentId, month, year),
    ])
    if (!ctx) return printError(Object.assign(new Error("Institute not found."), { statusCode: 404 }))

    const bytes = await buildStudentAttendancePdf({
      school: ctx.school,
      letterhead: ctx.letterhead,
      student: {
        firstName: detail.student?.fullName || "",
        admissionNumber: detail.student?.admissionNumber,
        rollNumber: detail.student?.rollNumber,
        gradeName: detail.student?.gradeName,
        sectionName: detail.student?.sectionName,
      },
      stats: detail.stats,
      marks: (detail.marks || []).map((m: { date: string; attendanceType?: string; status: string }) => ({
        date: m.date,
        attendanceType: m.attendanceType,
        status: m.status,
      })),
      month,
      year,
    })
    const name = (detail.student?.fullName || enrollmentId).replace(/[^\w.-]+/g, "-")
    return pdfResponse(bytes, `attendance-${name}-${year}-${String(month).padStart(2, "0")}.pdf`)
  } catch (error) {
    return printError(error)
  }
}
