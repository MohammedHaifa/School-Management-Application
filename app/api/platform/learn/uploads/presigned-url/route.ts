import { NextRequest, NextResponse } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { corporateRevokedResponse } from "@/lib/api/server-adapter"
import { getQueryBotUser } from "@/lib/backend/modules/query-bot/http-auth"
import {
  erpJwtFromRequest,
  isLearnConfigured,
  learnFetch,
} from "@/lib/backend/modules/learn/learn-client.js"
import { isUuid } from "@/lib/backend/modules/learn/learn-ids.js"
import { createLearnUploadSession } from "@/lib/backend/modules/learn/learn-upload.js"

export async function POST(req: NextRequest) {
  const blocked = corporateRevokedResponse(await Guard.action(req, "tenants:write"))
  if (blocked) return blocked
  const user = await getQueryBotUser(req)
  if (!user || user.userType !== "company") {
    return NextResponse.json({ error: "Company user required." }, { status: 403 })
  }
  if (!isLearnConfigured()) {
    return NextResponse.json({ error: "LEARN_API_URL is not set." }, { status: 503 })
  }
  const erpJwt = erpJwtFromRequest(req)
  if (!erpJwt) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 })
  }
  const body = await req.json().catch(() => ({}))
  const bookId = typeof body.bookId === "string" ? body.bookId : ""
  if (!isUuid(bookId)) {
    return NextResponse.json({ error: "bookId is required." }, { status: 400 })
  }
  const { status, json: book } = await learnFetch(`/v1/catalog/books/${bookId}`, {
    method: "GET",
    erpJwt,
  })
  if (status >= 400 || !book?.id) {
    return NextResponse.json({ error: "Book not found." }, { status: status >= 400 ? status : 404 })
  }
  try {
    const session = await createLearnUploadSession({
      book,
      filename: body.filename || "full.pdf",
      contentType: body.contentType || "application/pdf",
      size: body.size,
      origin: req.headers.get("origin"),
    })
    return NextResponse.json(session)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Could not sign upload"
    const statusCode = (error as { statusCode?: number }).statusCode || 500
    return NextResponse.json({ error: message }, { status: statusCode })
  }
}
