import logger from "../../utils/logger.js";

const COMPUTE_ROUTES_URL =
  "https://routes.googleapis.com/directions/v2:computeRoutes";
const FIELD_MASK =
  "routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline";
const TIMEOUT_MS = 5000;

/**
 * @param {string} error
 */
function noRoute(error) {
  return {
    ok: false,
    encodedPolyline: null,
    distanceMeters: null,
    durationSeconds: null,
    error,
  };
}

/**
 * @param {unknown} point
 * @returns {{ latitude: number, longitude: number } | null}
 */
function latLngPoint(point) {
  if (!point || typeof point !== "object") return null;
  const latitude = Number(point.latitude ?? point.lat);
  const longitude = Number(point.longitude ?? point.lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return null;
  }
  return { latitude, longitude };
}

/**
 * Google Routes duration is typically a protobuf Duration string ("324s").
 * @param {unknown} duration
 * @returns {number | null}
 */
function parseDurationSeconds(duration) {
  if (typeof duration === "number" && Number.isFinite(duration)) {
    return Math.round(duration);
  }
  if (typeof duration === "object" && duration && "seconds" in duration) {
    const seconds = Number(duration.seconds);
    return Number.isFinite(seconds) ? Math.round(seconds) : null;
  }
  if (typeof duration !== "string") return null;
  const match = duration.match(/^(\d+(?:\.\d+)?)s$/);
  if (!match) return null;
  return Math.round(Number(match[1]));
}

/**
 * Compute a single drive hop via Routes API Compute Routes Essentials.
 * Never logs GOOGLE_MAPS_SERVER_KEY or request headers.
 *
 * @param {{ origin: { latitude?: number, longitude?: number, lat?: number, lng?: number }, destination: { latitude?: number, longitude?: number, lat?: number, lng?: number } }} params
 * @returns {Promise<{ ok: boolean, encodedPolyline: string | null, distanceMeters: number | null, durationSeconds: number | null, error: string | null }>}
 */
export async function computeDriveHop({ origin, destination }) {
  const originLatLng = latLngPoint(origin);
  const destLatLng = latLngPoint(destination);
  if (!originLatLng || !destLatLng) {
    return noRoute("INVALID_COORDINATES");
  }

  const apiKey = process.env.GOOGLE_MAPS_SERVER_KEY;
  if (!apiKey) {
    logger.error("transport.routes.compute_hop missing GOOGLE_MAPS_SERVER_KEY");
    return noRoute("MISSING_API_KEY");
  }

  try {
    const response = await fetch(COMPUTE_ROUTES_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": FIELD_MASK,
      },
      body: JSON.stringify({
        origin: { location: { latLng: originLatLng } },
        destination: { location: { latLng: destLatLng } },
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_UNAWARE",
        polylineQuality: "OVERVIEW",
        computeAlternativeRoutes: false,
        languageCode: "en-IN",
        regionCode: "IN",
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      const googleStatus =
        payload?.error?.status || payload?.status || `HTTP_${response.status}`;
      const message = payload?.error?.message || "Google Routes request failed";
      logger.error("transport.routes.compute_hop", {
        ok: false,
        googleStatus,
        message,
      });
      if (googleStatus === "NOT_FOUND" || googleStatus === "ZERO_RESULTS") {
        return noRoute("NO_ROUTE");
      }
      return noRoute(googleStatus);
    }

    const route = payload?.routes?.[0];
    if (!route) {
      return noRoute("NO_ROUTE");
    }

    const encodedPolyline =
      typeof route.polyline?.encodedPolyline === "string" &&
      route.polyline.encodedPolyline.length > 0
        ? route.polyline.encodedPolyline
        : null;
    if (!encodedPolyline) {
      return noRoute("MISSING_POLYLINE");
    }

    const distanceMeters = Number.isFinite(route.distanceMeters)
      ? route.distanceMeters
      : null;
    const durationSeconds = parseDurationSeconds(route.duration);

    return {
      ok: true,
      encodedPolyline,
      distanceMeters,
      durationSeconds,
      error: null,
    };
  } catch (err) {
    const timedOut =
      err?.name === "TimeoutError" ||
      err?.name === "AbortError" ||
      err?.code === 23;
    const message = timedOut ? "TIMEOUT" : err?.message || "REQUEST_FAILED";
    logger.error("transport.routes.compute_hop", { ok: false, message });
    return noRoute(timedOut ? "TIMEOUT" : "REQUEST_FAILED");
  }
}
