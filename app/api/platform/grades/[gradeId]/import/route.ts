import { NextRequest, NextResponse } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import PlatformSyllabusService from "@/lib/backend/modules/platform-syllabus/platform-syllabus.service.js"
import { assertCompanyRequest } from "@/lib/backend/modules/platform-syllabus/assert-company"

/** Upload this grade only. Columns: subject, unit, topic */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ gradeId: string }> }
) {
  await Guard.action(req, "tenants:write")
  const denied = assertCompanyRequest(req)
  if (denied) return denied
  const { gradeId } = await params

  const formData = await req.formData()
  const file = formData.get("file")
  if (!(file instanceof File)) {
    return NextResponse.json(
      { status: "fail", message: "Missing file." },
      { status: 400 }
    )
  }

  if (!file.name.match(/\.(xlsx|xls|csv)$/i)) {
    return NextResponse.json(
      { status: "fail", message: "Use an .xlsx, .xls, or .csv file." },
      { status: 400 }
    )
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const result = await PlatformSyllabusService.importGradeFromBuffer(gradeId, buffer)
    return NextResponse.json(
      { status: result.success ? "success" : "fail", data: result, message: result.success ? "Grade imported." : "Import finished with errors." },
      { status: result.success ? 200 : 422 }
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Import failed"
    return NextResponse.json({ status: "fail", message }, { status: 400 })
  }
}
