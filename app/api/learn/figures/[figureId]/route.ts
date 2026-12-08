/**
 * Tenant BFF: GET /api/learn/figures/:id streams a published textbook figure.
 * The browser loads this with the session cookie. Learn checks the figure is live.
 */

import { NextRequest, NextResponse } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { corporateRevokedResponse } from "@/lib/api/server-adapter"
import {
  getQueryBotUser,
  requireTenantQueryBotUser,
} from "@/lib/backend/modules/query-bot/http-auth"
import {
  LearnUnavailableError,
  erpJwtFromRequest,
  isLearnConfigured,
  learnFetchRaw,
} from "@/lib/backend/modules/learn/learn-client.js"
import { isUuid } from "@/lib/backend/modules/learn/learn-ids.js"

export const maxDuration = 30

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ figureId: string }> }
) {
  const blocked = corporateRevokedResponse(
    await Guard.anyAction(req, ["query-bot:ask", "parent-portal:access"]),
  )
  if (blocked) return blocked
  try {
    if (!isLearnConfigured()) {
      return NextResponse.json(
        { error: "Learn is not configured.", code: "LEARN_UNAVAILABLE" },
        { status: 503 }
      )
    }
    const user = await getQueryBotUser(req)
    const authError = requireTenantQueryBotUser(user)
    if (authError) return authError
    const erpJwt = erpJwtFromRequest(req)
    if (!erpJwt) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 })
    }
    const { figureId } = await params
    if (!isUuid(figureId)) {
      return NextResponse.json({ error: "Figure not found." }, { status: 404 })
    }
    const result = await learnFetchRaw(`/v1/figures/${figureId}`, { method: "GET", erpJwt })
    if (result.status >= 400) {
      return NextResponse.json({ error: "Figure not found." }, { status: result.status })
    }
    return new NextResponse(new Uint8Array(result.body), {
      status: 200,
      headers: {
        "Content-Type": result.contentType.startsWith("image/") ? result.contentType : "image/png",
        "Cache-Control": "private, max-age=300",
      },
    })
  } catch (error: unknown) {
    if (error instanceof LearnUnavailableError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      )
    }
    const message = error instanceof Error ? error.message : "Could not load figure"
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
