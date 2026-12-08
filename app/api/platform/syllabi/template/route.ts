import { NextRequest, NextResponse } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import PlatformSyllabusService from "@/lib/backend/modules/platform-syllabus/platform-syllabus.service.js"
import { assertCompanyRequest } from "@/lib/backend/modules/platform-syllabus/assert-company"

/** Grade-wise empty template: subject, unit, topic */
export async function GET(req: NextRequest) {
  await Guard.action(req, "tenants:read")
  const denied = assertCompanyRequest(req)
  if (denied) return denied
  const buffer = PlatformSyllabusService.buildGradeTemplateBuffer()
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="grade-syllabus-template.xlsx"',
    },
  })
}
