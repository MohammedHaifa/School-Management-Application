import { NextRequest } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { pdfResponse, printError, tenantUser } from "@/lib/backend/modules/print/pdf-http.js"
import {
  buildIdCardSheetPdf,
  loadIdCardContext,
  SAMPLE_ID_CARD_PERSON,
} from "@/lib/backend/modules/print/id-card.js"

export async function GET(req: NextRequest) {
  try {
    await Guard.action(req, "settings:read")
    const { tenantId } = await tenantUser(req)
    const ctx = await loadIdCardContext(tenantId)
    if (!ctx) return printError(Object.assign(new Error("Institute not found."), { statusCode: 404 }))

    const bytes = await buildIdCardSheetPdf({
      school: ctx.school,
      template: ctx.template,
      people: [SAMPLE_ID_CARD_PERSON],
    })
    return pdfResponse(bytes, "id-card-sample.pdf")
  } catch (error) {
    return printError(error)
  }
}
