import { NextRequest, NextResponse } from "next/server"
import jwt from "jsonwebtoken"
import { extractAuthToken } from "@/lib/auth/auth-cookie"

export function assertCompanyRequest(req: NextRequest): NextResponse | null {
  const token = extractAuthToken(req)
  if (!token) {
    return NextResponse.json({ status: "fail", message: "Authentication required." }, { status: 401 })
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "your_jwt_secret") as {
      userType?: string
    }
    if (decoded?.userType !== "company") {
      return NextResponse.json({ status: "fail", message: "Company access only." }, { status: 403 })
    }
  } catch {
    return NextResponse.json({ status: "fail", message: "Invalid session." }, { status: 401 })
  }
  return null
}
