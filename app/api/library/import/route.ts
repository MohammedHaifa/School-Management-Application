import { NextRequest, NextResponse } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { extractAuthToken } from "@/lib/auth/auth-cookie"
import { corporateRevokedResponse } from "@/lib/api/server-adapter"
import jwt from "jsonwebtoken"
import { parseLibraryWorkbook, importAccessionRows } from "@/lib/backend/modules/library/library-import.js"

export async function POST(req: NextRequest) {
  const blocked = corporateRevokedResponse(await Guard.action(req, "library:manage"))
  if (blocked) return blocked

  try {
    const token = extractAuthToken(req)
    if (!token) {
      return NextResponse.json({ status: "fail", message: "Unauthorized" }, { status: 401 })
    }
    const decoded = jwt.decode(token) as { tenantId?: string } | null
    const tenantId = decoded?.tenantId
    if (!tenantId) {
      return NextResponse.json({ status: "fail", message: "Unauthorized" }, { status: 401 })
    }

    const formData = await req.formData()
    const file = formData.get("file") as File | null
    if (!file) {
      return NextResponse.json({ status: "fail", message: "File is required." }, { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const rows = parseLibraryWorkbook(buffer)
    if (rows.length > 10000) {
      return NextResponse.json(
        { status: "fail", message: "Import is limited to 10,000 rows." },
        { status: 400 },
      )
    }

    const preview = req.nextUrl.searchParams.get("preview") === "true"
    const result = await importAccessionRows(rows, tenantId, { preview })
    return NextResponse.json({
      status: result.ok ? "success" : "fail",
      data: result,
      message: preview
        ? "Import preview complete."
        : result.ok
          ? "Accessions imported."
          : "Import has errors.",
    })
  } catch (error: any) {
    return NextResponse.json(
      { status: "fail", message: error.message || "Import failed." },
      { status: 400 },
    )
  }
}
