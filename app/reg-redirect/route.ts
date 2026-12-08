import { NextRequest, NextResponse } from "next/server"
import { registrationTargetForKey } from "@/lib/backend/modules/communication/admin-invite-redirect.js"

/** SMS entry. Looks up the key and opens that record's registration page. */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") || ""
  const target = await registrationTargetForKey(id)
  if (!target) {
    return new NextResponse("This registration link is not valid.", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    })
  }
  const origin = target.origin || req.nextUrl.origin
  const url = new URL(target.path, origin)
  url.searchParams.set("token", target.token)
  return NextResponse.redirect(url, 302)
}
