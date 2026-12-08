/**
 * HTTP MCP JSON-RPC for the logged-in school session.
 *
 * POST /api/query-bot/mcp
 * tenantId / permissions come from the auth cookie — same helper as /api/query-bot.
 */

import { NextRequest, NextResponse } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"
import { corporateRevokedResponse } from "@/lib/api/server-adapter"
import { getQueryBotUser, requireTenantQueryBotUser } from "@/lib/backend/modules/query-bot/http-auth"

export async function POST(req: NextRequest) {
  const blocked = corporateRevokedResponse(
    await Guard.anyAction(req, ["query-bot:ask", "parent-portal:access"]),
  )
  if (blocked) return blocked
  const user = await getQueryBotUser(req)
  const authError = requireTenantQueryBotUser(user)
  if (authError) return authError

  const tenantUser = user as NonNullable<typeof user> & { tenantId: string }

  let message: { jsonrpc?: string; id?: unknown; method?: string; params?: unknown }
  try {
    message = await req.json()
  } catch {
    return NextResponse.json({ error: "Expected a JSON-RPC body." }, { status: 400 })
  }

  const { buildZaiContext } = await import("@/lib/backend/modules/query-bot/context.js")
  const { getPipelineVersion } = await import("@/lib/backend/modules/query-bot/feature-flags.js")
  const { handleMcpRequest } = await import("@/lib/backend/modules/query-bot/mcp/stdio-server.js")

  const context = await buildZaiContext({
    userId: tenantUser.userId,
    tenantId: tenantUser.tenantId,
    userType: tenantUser.userType,
    email: tenantUser.email,
    roleIds: tenantUser.roleIds || [],
    permVersion: tenantUser.permVersion || 0,
    pipelineVersion: getPipelineVersion(),
  })

  const response = await handleMcpRequest(context, message)
  if (!response) {
    return NextResponse.json({ jsonrpc: "2.0", result: {} })
  }
  return NextResponse.json(response)
}
