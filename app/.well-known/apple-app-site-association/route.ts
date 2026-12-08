import { NextResponse } from "next/server"

/**
 * iOS Universal Links for https://app.eduxsol.com/open.
 * Served only after EDUX_APPLE_TEAM_ID is set.
 */
export function GET() {
  const teamId = process.env.EDUX_APPLE_TEAM_ID?.trim()
  if (!teamId) return new NextResponse(null, { status: 404 })

  const bundleId = process.env.EDUX_IOS_BUNDLE_ID?.trim() || "com.edzul.edux"
  const body = {
    applinks: {
      apps: [],
      details: [
        {
          appID: `${teamId}.${bundleId}`,
          paths: ["/open", "/open/*"],
        },
      ],
    },
  }

  return NextResponse.json(body, {
    headers: { "Cache-Control": "public, max-age=3600" },
  })
}
