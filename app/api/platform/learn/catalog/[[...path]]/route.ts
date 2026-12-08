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
import { emptyLearnBody } from "@/lib/backend/modules/learn/learn-proxy.js"

export const maxDuration = 60

async function proxy(req: NextRequest, method: string) {
  const mutate = method !== "GET"
  const blocked = corporateRevokedResponse(
    await Guard.action(req, mutate ? "tenants:write" : "tenants:read"),
  )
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

  const suffix = req.nextUrl.pathname.replace(/^\/api\/platform\/learn\/catalog/, "") || ""
  const search = req.nextUrl.search || ""
  let body: unknown
  if (method !== "GET" && method !== "HEAD") {
    try {
      body = await req.json()
    } catch {
      body = undefined
    }
  }

  try {
    const { status, json } = await learnFetch(`/v1/catalog${suffix}`, {
      method,
      erpJwt,
      body,
      search,
    })
    if (emptyLearnBody(status)) return new NextResponse(null, { status })
    return NextResponse.json(json ?? {}, { status })
  } catch (error: unknown) {
    if (error instanceof LearnUnavailableError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.statusCode })
    }
    throw error
  }
}

export async function GET(req: NextRequest) {
  return proxy(req, "GET")
}

export async function POST(req: NextRequest) {
  return proxy(req, "POST")
}

export async function PATCH(req: NextRequest) {
  return proxy(req, "PATCH")
}

export async function DELETE(req: NextRequest) {
  return proxy(req, "DELETE")
}
