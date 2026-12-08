import { NextRequest, NextResponse } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { corporateRevokedResponse } from "@/lib/api/server-adapter"
import { getQueryBotUser } from "@/lib/backend/modules/query-bot/http-auth"
import {
  LearnUnavailableError,
  erpJwtFromRequest,
  isLearnConfigured,
  learnFetch,
} from "@/lib/backend/modules/learn/learn-client.js"
import { isUuid } from "@/lib/backend/modules/learn/learn-ids.js"
import { emptyLearnBody } from "@/lib/backend/modules/learn/learn-proxy.js"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const blocked = corporateRevokedResponse(await Guard.action(req, "tenants:read"))
  if (blocked) return blocked
  const user = await getQueryBotUser(req)
  if (!user || user.userType !== "company") {
    return NextResponse.json({ error: "Company user required." }, { status: 403 })
  }
  if (!isLearnConfigured()) {
    return NextResponse.json(
      { error: "LEARN_API_URL is not set.", code: "LEARN_UNAVAILABLE" },
      { status: 503 }
    )
  }
  const erpJwt = erpJwtFromRequest(req)
  if (!erpJwt) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 })
  }
  const { jobId } = await params
  if (!isUuid(jobId)) {
    return NextResponse.json({ error: "Ingest job not found." }, { status: 400 })
  }
  try {
    const { status, json } = await learnFetch(`/v1/ingest/${jobId}`, { method: "GET", erpJwt })
    if (emptyLearnBody(status)) return new NextResponse(null, { status })
    return NextResponse.json(json ?? {}, { status })
  } catch (error: unknown) {
    if (error instanceof LearnUnavailableError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.statusCode })
    }
    throw error
  }
}
