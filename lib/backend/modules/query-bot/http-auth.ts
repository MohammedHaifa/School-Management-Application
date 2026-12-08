/**
 * Shared session identity for ZAI HTTP routes (chat + MCP).
 * tenantId always comes from the JWT / user row — never from the request body.
 */

import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import jwt from "jsonwebtoken"
import { extractAuthToken } from "@/lib/auth/auth-cookie"

export type QueryBotUser = {
  userId: string
  email: string
  userType: string
  tenantId: string | null
  roleIds: string[]
  permVersion: number
}

export async function getQueryBotUser(req: NextRequest): Promise<QueryBotUser | null> {
  const token = extractAuthToken(req)
  if (!token) return null

  try {
    const secret = process.env.JWT_SECRET || "your_jwt_secret"
    const decoded = jwt.verify(token, secret) as {
      userId: string
      email: string
      userType: string
      tenantId?: string | null
      roleIds: string[]
      permVersion: number
    }

    const { assertCorporateSession } = await import("@/lib/backend/modules/corporates/corporate-session.js")
    await assertCorporateSession(decoded)

    if (decoded.userType === "company") {
      return { ...decoded, tenantId: null, userType: "company" }
    }

    if (decoded.tenantId) {
      return { ...decoded, tenantId: decoded.tenantId }
    }

    const { prisma } = await import("@/lib/backend/lib/prisma.js")
    const dbUser = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { tenantId: true, userType: true },
    })

    const userType = dbUser?.userType ?? decoded.userType
    if (userType === "company") {
      return { ...decoded, userType: "company", tenantId: null }
    }

    return {
      ...decoded,
      userType,
      tenantId: dbUser?.tenantId ?? null,
    }
  } catch {
    return null
  }
}

export function requireTenantQueryBotUser(user: QueryBotUser | null) {
  if (!user) {
    return NextResponse.json({ error: "Authentication required. Please log in." }, { status: 401 })
  }
  if (user.userType === "company") {
    return NextResponse.json(
      {
        error:
          "Company users cannot use the school AI Assistant. Sign in on a school domain as a tenant user.",
        code: "COMPANY_TENANT_FORBIDDEN",
      },
      { status: 403 }
    )
  }
  if (!user.tenantId) {
    return NextResponse.json(
      { error: "School context is required. Sign in on your school domain." },
      { status: 403 }
    )
  }
  return null
}
