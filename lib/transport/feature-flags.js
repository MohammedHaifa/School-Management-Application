/**
 * Transport route-builder and live-tracking flags.
 * Server flags gate APIs; NEXT_PUBLIC_* mirrors hide unfinished UX.
 */

export function isTransportRoutesEnabled() {
  return process.env.TRANSPORT_ROUTES_ENABLED === "true";
}

export function isTransportLiveTrackingEnabled() {
  return (
    isTransportRoutesEnabled() &&
    process.env.TRANSPORT_LIVE_TRACKING_ENABLED === "true"
  );
}

export function publicTransportFlags() {
  return {
    routes: process.env.NEXT_PUBLIC_TRANSPORT_ROUTES_ENABLED === "true",
    live: process.env.NEXT_PUBLIC_TRANSPORT_LIVE_TRACKING_ENABLED === "true",
    mapsKeyPresent: Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY),
  };
}
