import { NextRequest, NextResponse } from "next/server"
import { printError, tenantUser } from "@/lib/backend/modules/print/pdf-http.js"
import { assertCanPrintIdCards, loadIdCardBatch } from "@/lib/backend/modules/print/id-card-roster.js"

export async function GET(req: NextRequest) {
  try {
    await assertCanPrintIdCards(req)
    const { tenantId } = await tenantUser(req)
    const { meta } = await loadIdCardBatch(tenantId, {
      gradeId: req.nextUrl.searchParams.get("gradeId"),
      sectionId: req.nextUrl.searchParams.get("sectionId"),
      enrollmentId: req.nextUrl.searchParams.get("enrollmentId"),
      enrollmentIds: req.nextUrl.searchParams.get("enrollmentIds"),
    })
    return NextResponse.json({ status: "success", data: meta, message: "ID card roster is ready." })
  } catch (error) {
    return printError(error)
  }
}
