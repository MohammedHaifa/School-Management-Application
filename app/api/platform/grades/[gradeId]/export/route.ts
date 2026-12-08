import { NextRequest, NextResponse } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import PlatformSyllabusService from "@/lib/backend/modules/platform-syllabus/platform-syllabus.service.js"
import { assertCompanyRequest } from "@/lib/backend/modules/platform-syllabus/assert-company"

/** Download this grade only: subject, unit, topic */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ gradeId: string }> }
) {
  await Guard.action(req, "tenants:read")
  const denied = assertCompanyRequest(req)
  if (denied) return denied
  const { gradeId } = await params
  try {
    const { buffer, filename } = await PlatformSyllabusService.exportGradeBuffer(gradeId)
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Export failed"
    return NextResponse.json({ status: "fail", message }, { status: 400 })
  }
}
