/** Encoded polyline encode/decode (Google algorithm, 1e5 precision). */

export function decodeEncodedPolyline(encoded) {
  if (!encoded || typeof encoded !== "string") return [];
  const points = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dlat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dlat;
    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dlng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dlng;
    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}

function encodeSigned(value) {
  let encoded = value < 0 ? ~(value << 1) : value << 1;
  let out = "";
  while (encoded >= 0x20) {
    out += String.fromCharCode((0x20 | (encoded & 0x1f)) + 63);
    encoded >>= 5;
  }
  out += String.fromCharCode(encoded + 63);
  return out;
}

export function encodePolyline(points) {
  let lastLat = 0;
  let lastLng = 0;
  let result = "";
  for (const point of points || []) {
    const lat = Math.round(Number(point.lat) * 1e5);
    const lng = Math.round(Number(point.lng) * 1e5);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    result += encodeSigned(lat - lastLat);
    result += encodeSigned(lng - lastLng);
    lastLat = lat;
    lastLng = lng;
  }
  return result || null;
}

export function concatEncodedPolylines(encodedList) {
  const hops = (encodedList || []).filter((value) => typeof value === "string" && value.length > 0);
  if (hops.length === 0) return null;
  if (hops.length === 1) return hops[0];
  const points = hops.flatMap((hop) => decodeEncodedPolyline(hop));
  return encodePolyline(points);
}
