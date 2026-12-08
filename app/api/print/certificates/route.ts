import { NextRequest } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { pdfResponse, printError, tenantUser } from "@/lib/backend/modules/print/pdf-http.js"
import {
  buildCertificatePdf,
  certificateFilename,
  loadCertificatePrintContext,
  loadCertificateStudent,
  loadCertificateType,
  tokensFromStudent,
} from "@/lib/backend/modules/print/certificate.js"

export async function GET(req: NextRequest) {
  try {
    await Guard.action(req, "students:read")
    const { tenantId } = await tenantUser(req)
    const typeId = req.nextUrl.searchParams.get("typeId") || ""
    const studentId = req.nextUrl.searchParams.get("studentId") || ""
    if (!typeId) {
      return printError(Object.assign(new Error("Certificate type is required."), { statusCode: 400 }))
    }
    if (!studentId) {
      return printError(Object.assign(new Error("Student is required."), { statusCode: 400 }))
    }

    const ctx = await loadCertificatePrintContext(tenantId)
    if (!ctx?.school) return printError(Object.assign(new Error("Institute not found."), { statusCode: 404 }))

    const type = await loadCertificateType(tenantId, typeId)
    if (!type || !type.isActive) {
      return printError(Object.assign(new Error("Certificate type not found."), { statusCode: 404 }))
    }

    const loaded = await loadCertificateStudent(tenantId, studentId)
    if (!loaded) {
      return printError(Object.assign(new Error("Student not found."), { statusCode: 404 }))
    }

    const tokens = tokensFromStudent(loaded.student, {
      academicYear: loaded.academicYear,
      schoolName: ctx.school.schoolName,
    })
    const bytes = await buildCertificatePdf({
      school: ctx.school,
      letterhead: ctx.letterhead,
      type,
      tokens,
    })
    return pdfResponse(bytes, certificateFilename(type.name, tokens.studentName))
  } catch (error) {
    return printError(error)
  }
}
