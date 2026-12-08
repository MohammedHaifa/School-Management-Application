import { NextRequest, NextResponse } from "next/server"
import { Guard } from "@/lib/backend/rbac/guards.js"

export async function GET(req: NextRequest) {
  await Guard.action(req, "tenants:read")
  const { prisma } = await import("@/lib/backend/lib/prisma.js")
  const rows = await prisma.walkthroughRequest.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  })
  return NextResponse.json({ data: rows })
}
