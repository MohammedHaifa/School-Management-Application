import { NextResponse } from "next/server"

/**
 * Android App Links for https://app.eduxsol.com/open.
 * Served only after EDUX_ANDROID_SHA256 is set (comma-separated release fingerprints).
 */
export function GET() {
  const sha = process.env.EDUX_ANDROID_SHA256?.trim()
  if (!sha) return new NextResponse(null, { status: 404 })

  const packageName = process.env.EDUX_ANDROID_PACKAGE?.trim() || "com.edzul.edux"
  const body = [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: packageName,
        sha256_cert_fingerprints: sha.split(",").map((item) => item.trim()).filter(Boolean),
      },
    },
  ]

  return NextResponse.json(body, {
    headers: { "Cache-Control": "public, max-age=3600" },
  })
}
