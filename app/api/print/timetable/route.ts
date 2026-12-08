import { NextRequest } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { pdfResponse, printError, tenantUser } from "@/lib/backend/modules/print/pdf-http.js"
import { loadPrintContext } from "@/lib/backend/modules/print/pdf-document.js"
import { buildClassTimetablePdf } from "@/lib/backend/modules/print/pdf-academic.js"
import TimetableEntryService from "@/lib/backend/modules/timetable-entries/timetableEntry.service.js"
import { prisma } from "@/lib/backend/lib/prisma.js"

export async function GET(req: NextRequest) {
  try {
    await Guard.action(req, "timetable:read")
    const { tenantId } = await tenantUser(req)
    const sectionId = req.nextUrl.searchParams.get("sectionId")
    const academicYearId = req.nextUrl.searchParams.get("academicYearId")
    const requestedStructureId = req.nextUrl.searchParams.get("structureId")
    if (!sectionId || !academicYearId) {
      return printError(Object.assign(new Error("sectionId and academicYearId are required."), { statusCode: 400 }))
    }

    const [ctx, section, year, entries] = await Promise.all([
      loadPrintContext(tenantId),
      prisma.section.findFirst({
        where: { id: sectionId, tenantId },
        select: { sectionName: true, structureId: true, grade: { select: { gradeName: true } } },
      }),
      prisma.academicYear.findFirst({
        where: { id: academicYearId, tenantId },
        select: { name: true },
      }),
      TimetableEntryService.getGridForSection(tenantId, sectionId, academicYearId),
    ])
    if (!ctx) return printError(Object.assign(new Error("Institute not found."), { statusCode: 404 }))
    if (!section) return printError(Object.assign(new Error("Section not found."), { statusCode: 404 }))

    const structureId = requestedStructureId || section.structureId
    let periods = []
    if (structureId) {
      const structure = await prisma.timetableStructure.findFirst({
        where: { id: structureId, tenantId },
        select: { id: true },
      })
      if (structure) {
        periods = await prisma.timetablePeriod.findMany({
          where: { tenantId, structureId: structure.id },
          orderBy: { sortOrder: "asc" },
          select: { id: true, name: true, type: true, startTime: true, endTime: true, sortOrder: true },
        })
      }
    }

    const sectionName = [section.grade?.gradeName, section.sectionName].filter(Boolean).join(" · ")
    const bytes = await buildClassTimetablePdf({
      school: ctx.school,
      letterhead: ctx.letterhead,
      sectionName,
      academicYearName: year?.name,
      periods,
      entries,
    })
    return pdfResponse(bytes, `timetable-${(sectionName || sectionId).replace(/[^\w.-]+/g, "-")}.pdf`)
  } catch (error) {
    return printError(error)
  }
}
