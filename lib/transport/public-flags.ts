/** Client-safe mirrors of transport rollout flags. */

export function isPublicTransportRoutesEnabled() {
  return process.env.NEXT_PUBLIC_TRANSPORT_ROUTES_ENABLED === "true"
}

export function isPublicTransportLiveEnabled() {
  return (
    isPublicTransportRoutesEnabled() &&
    process.env.NEXT_PUBLIC_TRANSPORT_LIVE_TRACKING_ENABLED === "true"
  )
}

export function googleMapsBrowserKey() {
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY || ""
}
