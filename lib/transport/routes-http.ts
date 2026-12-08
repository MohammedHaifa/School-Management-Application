import { NextResponse } from "next/server"
import { isTransportRoutesEnabled } from "./feature-flags.js"

/** 404 (not 403) when route APIs are flagged off. */
export function transportRoutesDisabledResponse() {
  if (isTransportRoutesEnabled()) return null
  return NextResponse.json({ code: "FEATURE_DISABLED" }, { status: 404 })
}
