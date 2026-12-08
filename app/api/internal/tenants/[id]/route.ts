import { NextRequest, NextResponse } from "next/server"

function unauthorized() {
  return NextResponse.json({ status: "fail", message: "Unauthorized" }, { status: 401 })
}

function assertOpsSecret(req: NextRequest) {
  const expected = process.env.OPS_INTERNAL_SECRET
  const got = req.headers.get("x-ops-secret")
  return Boolean(expected && got && got === expected)
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (!assertOpsSecret(req)) return unauthorized()
  const { id } = await ctx.params
  try {
    const body = await req.json()
    const TenantService = (await import("@backend/modules/tenants/tenant.service.js")).default
    const tenant = await TenantService.updateTenant(id, body)
    return NextResponse.json({ status: "success", data: tenant })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update tenant."
    return NextResponse.json({ status: "fail", message }, { status: 400 })
  }
}
