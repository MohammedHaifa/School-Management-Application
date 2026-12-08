import { prisma } from "../../lib/prisma.js";
import logger from "../../utils/logger.js";
import { concatEncodedPolylines } from "../../../transport/polyline.js";

const STALE_MS = 6 * 60 * 60 * 1000;
const LIVE_MS = 2 * 60 * 1000;
const MIN_PING_MS = 8000;

export class TripHttpError extends Error {
  constructor(message, statusCode = 400, code = "TRIP_ERROR") {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function tripSignal(trip) {
  if (!trip || trip.status !== "in_progress") return "none";
  if (!trip.lastPingAt) return "lost";
  const age = Date.now() - new Date(trip.lastPingAt).getTime();
  return age <= LIVE_MS ? "live" : "lost";
}

export function mapTripOut(trip) {
  if (!trip) return null;
  return {
    id: trip.id,
    status: trip.status,
    direction: trip.direction,
    startedAt: trip.startedAt,
    endedAt: trip.endedAt || null,
    lastLatitude: trip.lastLatitude,
    lastLongitude: trip.lastLongitude,
    lastAccuracyM: trip.lastAccuracyM,
    lastPingAt: trip.lastPingAt,
    encodedPolyline: trip.encodedPolyline || null,
    routeId: trip.routeId || null,
    vehicleId: trip.vehicleId,
    signal: tripSignal(trip),
  };
}

function parseCoord(value, label) {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new TripHttpError(`${label} must be a number.`);
  if (label === "Latitude" && (n < -90 || n > 90)) {
    throw new TripHttpError("Latitude must be between -90 and 90.");
  }
  if (label === "Longitude" && (n < -180 || n > 180)) {
    throw new TripHttpError("Longitude must be between -180 and 180.");
  }
  return n;
}

async function resolveDriverId(tenantId, userId) {
  if (!userId) return null;
  const teacher = await prisma.teacher.findFirst({
    where: { tenantId, userId },
    select: { id: true },
  });
  return teacher?.id || null;
}

async function endStaleTrips(tenantId, vehicleId) {
  const cutoff = new Date(Date.now() - STALE_MS);
  await prisma.transportTrip.updateMany({
    where: {
      tenantId,
      vehicleId,
      status: "in_progress",
      OR: [{ lastPingAt: { lt: cutoff } }, { lastPingAt: null, startedAt: { lt: cutoff } }],
    },
    data: { status: "ended", endedAt: new Date() },
  });
}

async function snapshotRoutePolyline(tenantId, routeId) {
  if (!routeId) return null;
  const route = await prisma.transportRoute.findFirst({
    where: { id: routeId, tenantId },
    select: {
      encodedPolyline: true,
      stops: { orderBy: { sequence: "asc" }, select: { encodedPolyline: true } },
    },
  });
  if (!route) return null;
  if (route.encodedPolyline) return route.encodedPolyline;
  return concatEncodedPolylines(route.stops.map((stop) => stop.encodedPolyline));
}

async function findRouteForVehicle(tenantId, vehicleId) {
  const link = await prisma.transportRouteVehicle.findFirst({
    where: { tenantId, vehicleId },
    select: { routeId: true, route: { select: { id: true, name: true } } },
  });
  return link?.route || null;
}

export async function getCurrentTrip(tenantId, vehicleId) {
  const trip = await prisma.transportTrip.findFirst({
    where: { tenantId, vehicleId, status: "in_progress" },
  });
  return mapTripOut(trip);
}

function normalizePlate(value) {
  if (value == null) return null;
  const compact = String(value)
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return compact || null;
}

async function assertNoOverlappingPlateTrip(tenantId, vehicle) {
  const plate = normalizePlate(vehicle.registrationNumber);
  if (!plate) return;

  const others = await prisma.vehicle.findMany({
    where: { tenantId, id: { not: vehicle.id }, registrationNumber: { not: null } },
    select: { id: true, name: true, registrationNumber: true },
  });
  const siblingIds = others
    .filter((row) => normalizePlate(row.registrationNumber) === plate)
    .map((row) => row.id);
  if (!siblingIds.length) return;

  await Promise.all(siblingIds.map((id) => endStaleTrips(tenantId, id)));

  const busy = await prisma.transportTrip.findFirst({
    where: { tenantId, vehicleId: { in: siblingIds }, status: "in_progress" },
    include: { vehicle: { select: { name: true } } },
  });
  if (busy) {
    const otherName = busy.vehicle?.name || "another school number";
    throw new TripHttpError(
      `This plate is already on a trip as ${otherName}. End that trip before starting this duty.`,
      409,
      "TRIP_IN_PROGRESS",
    );
  }
}

export async function startTrip(tenantId, vehicleId, userId, data = {}) {
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, tenantId },
    select: { id: true, name: true, registrationNumber: true },
  });
  if (!vehicle) throw new TripHttpError("Vehicle not found.", 404, "NOT_FOUND");

  await endStaleTrips(tenantId, vehicleId);

  const existing = await prisma.transportTrip.findFirst({
    where: { tenantId, vehicleId, status: "in_progress" },
    select: { id: true },
  });
  if (existing) {
    throw new TripHttpError("A trip is already in progress for this vehicle.", 409, "TRIP_IN_PROGRESS");
  }

  await assertNoOverlappingPlateTrip(tenantId, vehicle);

  const route = await findRouteForVehicle(tenantId, vehicleId);
  const encodedPolyline = await snapshotRoutePolyline(tenantId, route?.id);
  const driverId = await resolveDriverId(tenantId, userId);
  const direction = data.direction === "drop" ? "drop" : "pickup";

  try {
    const trip = await prisma.transportTrip.create({
      data: {
        tenantId,
        vehicleId,
        routeId: route?.id || null,
        driverId,
        status: "in_progress",
        direction,
        encodedPolyline,
      },
    });
    logger.info("transport.trips.start", { tenantId, vehicleId, tripId: trip.id, routeId: route?.id || null });
    return mapTripOut(trip);
  } catch (error) {
    if (error?.code === "P2002") {
      throw new TripHttpError("A trip is already in progress for this vehicle.", 409, "TRIP_IN_PROGRESS");
    }
    throw error;
  }
}

export async function pingTrip(tenantId, vehicleId, data = {}) {
  const trip = await prisma.transportTrip.findFirst({
    where: { tenantId, vehicleId, status: "in_progress" },
  });
  if (!trip) throw new TripHttpError("No trip is in progress.", 409, "NO_ACTIVE_TRIP");

  if (trip.lastPingAt && Date.now() - new Date(trip.lastPingAt).getTime() < MIN_PING_MS) {
    throw new TripHttpError("Ping too frequent.", 429, "PING_TOO_FREQUENT");
  }

  const lastLatitude = parseCoord(data.latitude ?? data.lat, "Latitude");
  const lastLongitude = parseCoord(data.longitude ?? data.lng, "Longitude");
  const lastAccuracyM =
    data.accuracy == null || data.accuracy === ""
      ? null
      : Number.isFinite(Number(data.accuracy))
        ? Number(data.accuracy)
        : null;

  const updated = await prisma.transportTrip.update({
    where: { id: trip.id },
    data: {
      lastLatitude,
      lastLongitude,
      lastAccuracyM,
      lastPingAt: new Date(),
    },
  });
  const ageSec = updated.lastPingAt
    ? Math.round((Date.now() - new Date(updated.lastPingAt).getTime()) / 1000)
    : 0;
  logger.info("transport.trips.ping", { tenantId, vehicleId, tripId: trip.id, ageSec });
  return mapTripOut(updated);
}

export async function endTrip(tenantId, vehicleId) {
  const trip = await prisma.transportTrip.findFirst({
    where: { tenantId, vehicleId, status: "in_progress" },
  });
  if (!trip) throw new TripHttpError("No trip is in progress.", 409, "NO_ACTIVE_TRIP");

  const updated = await prisma.transportTrip.update({
    where: { id: trip.id },
    data: { status: "ended", endedAt: new Date() },
  });
  logger.info("transport.trips.end", { tenantId, vehicleId, tripId: trip.id });
  return mapTripOut(updated);
}

export async function findActiveTripForVehicle(tenantId, vehicleId) {
  if (!vehicleId) return null;
  return prisma.transportTrip.findFirst({
    where: { tenantId, vehicleId, status: "in_progress" },
  });
}

export async function getParentLiveByEnrollment(tenantId, userId, enrollmentId) {
  if (!enrollmentId) throw new TripHttpError("enrollmentId is required.", 400, "BAD_REQUEST");

  const parent = await prisma.parent.findFirst({
    where: { userId, tenantId, deletedAt: null },
    select: { id: true },
  });
  if (!parent) throw new TripHttpError("Not found.", 404, "NOT_FOUND");

  const enrollment = await prisma.studentEnrollment.findFirst({
    where: { id: enrollmentId, tenantId },
    select: { id: true, studentId: true },
  });
  if (!enrollment) throw new TripHttpError("Not found.", 404, "NOT_FOUND");

  const link = await prisma.studentParent.findFirst({
    where: { tenantId, parentId: parent.id, studentId: enrollment.studentId },
    select: { id: true },
  });
  if (!link) throw new TripHttpError("Not found.", 404, "NOT_FOUND");

  const assignment = await prisma.studentTransportAssignment.findFirst({
    where: { tenantId, enrollmentId, isActive: true },
    select: { vehicleId: true },
  });
  if (!assignment?.vehicleId) {
    return {
      enrollmentId,
      vehicleId: null,
      status: "none",
      signal: "none",
      latitude: null,
      longitude: null,
      lastPingAt: null,
      encodedPolyline: null,
      updatedAt: new Date().toISOString(),
    };
  }

  const trip = await findActiveTripForVehicle(tenantId, assignment.vehicleId);
  return {
    enrollmentId,
    vehicleId: assignment.vehicleId,
    status: trip ? "in_progress" : "none",
    signal: tripSignal(trip),
    latitude: trip?.lastLatitude ?? null,
    longitude: trip?.lastLongitude ?? null,
    lastPingAt: trip?.lastPingAt ?? null,
    encodedPolyline: trip?.encodedPolyline ?? null,
    updatedAt: new Date().toISOString(),
  };
}
