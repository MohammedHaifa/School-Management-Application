import { NextRequest, NextResponse } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { corporateRevokedResponse } from "@/lib/api/server-adapter"
import { importOpeningPayments } from "@/lib/backend/modules/fees/opening-payment-import.js"

const MAX_BYTES = 5 * 1024 * 1024

export async function POST(req: NextRequest) {
  try {
    const blocked = corporateRevokedResponse(await Guard.action(req, "fee-payments:collect"))
    if (blocked) return blocked
    const user = (req as NextRequest & { user?: { tenantId?: string; userId?: string } }).user
    const tenantId = user?.tenantId
    if (!tenantId) {
      return NextResponse.json({ status: "fail", message: "Authentication required." }, { status: 401 })
    }

    const formData = await req.formData()
    const file = formData.get("file")
    const academicYearId = String(formData.get("academicYearId") || "").trim()
    if (!(file instanceof File)) {
      return NextResponse.json({ status: "fail", message: "Choose a CSV or Excel file." }, { status: 400 })
    }
    if (!academicYearId) {
      return NextResponse.json({ status: "fail", message: "Choose an academic year first." }, { status: 400 })
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ status: "fail", message: "The file must be 5 MB or smaller." }, { status: 400 })
    }
    if (!file.name.match(/\.(xlsx|xls|csv)$/i)) {
      return NextResponse.json({ status: "fail", message: "Use a .csv, .xlsx, or .xls file." }, { status: 400 })
    }

    const preview = req.nextUrl.searchParams.get("preview") === "true"
    const result = await importOpeningPayments(Buffer.from(await file.arrayBuffer()), tenantId, academicYearId, {
      preview,
      userId: user?.userId || null,
    })
    if (result.fileError) {
      return NextResponse.json({ status: "fail", message: result.fileError }, { status: 400 })
    }

    return NextResponse.json({
      status: "success",
      message: preview ? "Import preview ready." : "Payments imported.",
      data: result,
    })
  } catch (error: unknown) {
    const status = typeof (error as { statusCode?: number })?.statusCode === "number"
      ? (error as { statusCode: number }).statusCode
      : 500
    if (status >= 500) console.error("Opening fee import error:", error)
    const message = error instanceof Error ? error.message : "Import failed."
    return NextResponse.json(
      { status: "fail", message },
      { status: status >= 400 && status < 600 ? status : 500 },
    )
  }
}
