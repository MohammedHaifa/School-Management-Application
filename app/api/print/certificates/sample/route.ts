import { NextRequest } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { pdfResponse, printError, tenantUser } from "@/lib/backend/modules/print/pdf-http.js"
import {
  buildCertificatePdf,
  loadCertificatePrintContext,
  loadCertificateType,
  SAMPLE_CERTIFICATE_PERSON,
} from "@/lib/backend/modules/print/certificate.js"

export async function GET(req: NextRequest) {
  try {
    await Guard.action(req, "settings:read")
    const { tenantId } = await tenantUser(req)
    const typeId = req.nextUrl.searchParams.get("typeId") || ""
    if (!typeId) {
      return printError(Object.assign(new Error("Certificate type is required."), { statusCode: 400 }))
    }

    const ctx = await loadCertificatePrintContext(tenantId)
    if (!ctx?.school) return printError(Object.assign(new Error("Institute not found."), { statusCode: 404 }))

    const type = await loadCertificateType(tenantId, typeId)
    if (!type) {
      return printError(Object.assign(new Error("Certificate type not found."), { statusCode: 404 }))
    }

    const bytes = await buildCertificatePdf({
      school: ctx.school,
      letterhead: ctx.letterhead,
      type,
      tokens: {
        ...SAMPLE_CERTIFICATE_PERSON,
        schoolName: ctx.school.schoolName || SAMPLE_CERTIFICATE_PERSON.schoolName,
      },
    })
    return pdfResponse(bytes, "certificate-sample.pdf")
  } catch (error) {
    return printError(error)
  }
}
