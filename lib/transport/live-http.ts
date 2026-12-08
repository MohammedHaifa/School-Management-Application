import { NextResponse } from "next/server"
import { isTransportLiveTrackingEnabled } from "./feature-flags.js"

/** 404 (not 403) when live-tracking APIs are flagged off. */
export function transportLiveDisabledResponse() {
  if (isTransportLiveTrackingEnabled()) return null
  return NextResponse.json({ code: "FEATURE_DISABLED" }, { status: 404 })
}
