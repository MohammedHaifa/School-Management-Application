import { NextRequest } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { pdfResponse, printError, tenantUser } from "@/lib/backend/modules/print/pdf-http.js"
import { loadPrintContext } from "@/lib/backend/modules/print/pdf-document.js"
import { buildAttendanceRegisterPdf } from "@/lib/backend/modules/print/pdf-academic.js"
import AttendanceService from "@/lib/backend/modules/attendance/attendance.service.js"
import { prisma } from "@/lib/backend/lib/prisma.js"

export async function GET(req: NextRequest) {
  try {
    await Guard.action(req, "attendance:read")
    const { tenantId } = await tenantUser(req)
    const sectionId = req.nextUrl.searchParams.get("sectionId")
    const month = Number(req.nextUrl.searchParams.get("month"))
    const year = Number(req.nextUrl.searchParams.get("year"))
    if (!sectionId || !month || !year) {
      return printError(Object.assign(new Error("sectionId, month, and year are required."), { statusCode: 400 }))
    }

    const [ctx, register, section] = await Promise.all([
      loadPrintContext(tenantId),
      AttendanceService.getAttendanceRegister(tenantId, sectionId, month, year),
      prisma.section.findFirst({
        where: { id: sectionId, tenantId },
        select: { sectionName: true, grade: { select: { gradeName: true } } },
      }),
    ])
    if (!ctx) return printError(Object.assign(new Error("Institute not found."), { statusCode: 404 }))

    const sectionName = [section?.grade?.gradeName, section?.sectionName].filter(Boolean).join(" · ")
    const bytes = await buildAttendanceRegisterPdf({
      school: ctx.school,
      letterhead: ctx.letterhead,
      sectionName,
      month,
      year,
      enrollments: register.enrollments,
      attendance: register.attendance,
    })
    return pdfResponse(bytes, `attendance-${sectionName || sectionId}-${year}-${String(month).padStart(2, "0")}.pdf`.replace(/[^\w.-]+/g, "-"))
  } catch (error) {
    return printError(error)
  }
}
