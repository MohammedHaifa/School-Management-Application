import { NextRequest, NextResponse } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { corporateRevokedResponse } from "@/lib/api/server-adapter"
import { getQueryBotUser } from "@/lib/backend/modules/query-bot/http-auth"
import { signLearnReadUrl } from "@/lib/backend/modules/learn/learn-upload.js"

export async function GET(req: NextRequest) {
  const blocked = corporateRevokedResponse(await Guard.action(req, "tenants:read"))
  if (blocked) return blocked
  const user = await getQueryBotUser(req)
  if (!user || user.userType !== "company") {
    return NextResponse.json({ error: "Company user required." }, { status: 403 })
  }
  const gcsUri = req.nextUrl.searchParams.get("gcsUri")
  if (!gcsUri) {
    return NextResponse.json({ error: "gcsUri is required." }, { status: 400 })
  }
  try {
    const url = await signLearnReadUrl(gcsUri)
    return NextResponse.json({ url })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Could not sign preview"
    const statusCode = (error as { statusCode?: number }).statusCode || 500
    return NextResponse.json({ error: message }, { status: statusCode })
  }
}
