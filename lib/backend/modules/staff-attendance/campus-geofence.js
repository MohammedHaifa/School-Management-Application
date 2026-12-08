const EARTH_METERS = 6_371_000;
const MAX_ACCURACY_SLACK_METERS = 75;
const MIN_RADIUS_METERS = 50;
const DEFAULT_RADIUS_METERS = 200;

export function parseCoordinate(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export function parseGpsFix(data = {}, actionLabel = "check in") {
  const lat = parseCoordinate(data.lat);
  const lng = parseCoordinate(data.lng);
  const accuracy = parseCoordinate(data.accuracy);

  if (lat === null || lng === null) {
    return {
      ok: false,
      error: `Location is required to ${actionLabel}. Enable GPS and try again.`,
    };
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return { ok: false, error: "Invalid GPS coordinates." };
  }

  return {
    ok: true,
    lat,
    lng,
    accuracy: accuracy != null && accuracy >= 0 ? accuracy : null,
  };
}

export function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return EARTH_METERS * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function evaluateCampusPresence(fix, campus) {
  const campusLat = parseCoordinate(campus?.campusLat);
  const campusLng = parseCoordinate(campus?.campusLng);
  if (campusLat === null || campusLng === null) {
    return { configured: false, onCampus: null, distanceMeters: null };
  }

  const radius = Number.isFinite(Number(campus?.campusRadiusMeters))
    ? Math.max(MIN_RADIUS_METERS, Number(campus.campusRadiusMeters))
    : DEFAULT_RADIUS_METERS;
  const distanceMeters = Math.round(haversineMeters(fix.lat, fix.lng, campusLat, campusLng));
  const slack = fix.accuracy != null ? Math.min(fix.accuracy, MAX_ACCURACY_SLACK_METERS) : 0;
  const onCampus = distanceMeters <= radius + slack;

  return { configured: true, onCampus, distanceMeters, radiusMeters: radius };
}

export function requireOnCampus(fix, campus, actionLabel = "check in") {
  const result = evaluateCampusPresence(fix, campus);
  if (result.configured && result.onCampus === false) {
    const distance =
      result.distanceMeters >= 1000
        ? `${(result.distanceMeters / 1000).toFixed(1)} km`
        : `${result.distanceMeters} m`;
    const verb = actionLabel === "check out" ? "Check-out" : "Check-in";
    throw new Error(
      `You appear to be ${distance} from campus. ${verb} is only allowed at school.`,
    );
  }
  return result;
}

export function parseCampusPin(data = {}) {
  const updates = {};
  const hasLat = data.campusLat !== undefined;
  const hasLng = data.campusLng !== undefined;
  const hasRadius = data.campusRadiusMeters !== undefined;

  if (hasLat || hasLng) {
    const rawLat = data.campusLat;
    const rawLng = data.campusLng;
    const clearing =
      (rawLat === null || rawLat === "") && (rawLng === null || rawLng === "");

    if (clearing) {
      updates.campusLat = null;
      updates.campusLng = null;
    } else {
      const lat = parseCoordinate(rawLat);
      const lng = parseCoordinate(rawLng);
      if (lat === null || lng === null) {
        throw new Error("Campus latitude and longitude are both required.");
      }
      if (lat < -90 || lat > 90) {
        throw new Error("Campus latitude must be between -90 and 90.");
      }
      if (lng < -180 || lng > 180) {
        throw new Error("Campus longitude must be between -180 and 180.");
      }
      updates.campusLat = lat;
      updates.campusLng = lng;
    }
  }

  if (hasRadius) {
    if (data.campusRadiusMeters === null || data.campusRadiusMeters === "") {
      updates.campusRadiusMeters = DEFAULT_RADIUS_METERS;
    } else {
      const radius = Number.parseInt(data.campusRadiusMeters, 10);
      if (!Number.isFinite(radius) || radius < MIN_RADIUS_METERS || radius > 5000) {
        throw new Error("Campus radius must be between 50 and 5,000 meters.");
      }
      updates.campusRadiusMeters = radius;
    }
  }

  return updates;
}
