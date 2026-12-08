import { NextRequest, NextResponse } from "next/server"
import { printError, tenantUser } from "@/lib/backend/modules/print/pdf-http.js"
import { assertCanPrintIdCards, buildIdCardDownload } from "@/lib/backend/modules/print/id-card-roster.js"

export async function GET(req: NextRequest) {
  try {
    await assertCanPrintIdCards(req)
    const { tenantId } = await tenantUser(req)
    const data = await buildIdCardDownload(tenantId, printQuery(req))
    return NextResponse.json({ status: "success", data, message: "ID cards are ready." })
  } catch (error) {
    return printError(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    await assertCanPrintIdCards(req)
    const { tenantId } = await tenantUser(req)
    const body = await req.json().catch(() => null)
    const payload = body && typeof body === "object" && !Array.isArray(body) ? body : {}
    const data = await buildIdCardDownload(tenantId, {
      gradeId: payload.gradeId,
      sectionId: payload.sectionId,
      enrollmentId: payload.enrollmentId,
      enrollmentIds: payload.enrollmentIds,
    })
    return NextResponse.json({ status: "success", data, message: "ID cards are ready." })
  } catch (error) {
    return printError(error)
  }
}

function printQuery(req: NextRequest) {
  return {
    gradeId: req.nextUrl.searchParams.get("gradeId"),
    sectionId: req.nextUrl.searchParams.get("sectionId"),
    enrollmentId: req.nextUrl.searchParams.get("enrollmentId"),
    enrollmentIds: req.nextUrl.searchParams.get("enrollmentIds"),
  }
}
