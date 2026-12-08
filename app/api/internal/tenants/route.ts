import { NextRequest, NextResponse } from "next/server"

/**
 * Ops provision API. Called by edzul-ops with x-ops-secret.
 * Creates the school row, admin invite, entitlements, and default roles.
 */
function unauthorized() {
  return NextResponse.json({ status: "fail", message: "Unauthorized" }, { status: 401 })
}

function assertOpsSecret(req: NextRequest) {
  const expected = process.env.OPS_INTERNAL_SECRET
  const got = req.headers.get("x-ops-secret")
  if (!expected || !got || got !== expected) return false
  return true
}

export async function POST(req: NextRequest) {
  if (!assertOpsSecret(req)) return unauthorized()

  try {
    const body = await req.json()
    const TenantService = (await import("@backend/modules/tenants/tenant.service.js")).default
    const { tenant, invite } = await TenantService.onboardTenant(body, {
      headers: Object.fromEntries(req.headers),
    })
    const { token: _token, ...publicInvite } = invite
    return NextResponse.json({
      status: "success",
      data: { ...tenant, invite: publicInvite },
      message: "Tenant created. Share the one-time setup link with the school admin.",
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create tenant."
    return NextResponse.json({ status: "fail", message }, { status: 400 })
  }
}
