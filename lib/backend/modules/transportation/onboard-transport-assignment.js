/**
 * Onboard / Excel import only stores the student's pickup point.
 * Vehicle stays on the route that owns that stop.
 */

import { isTransportRoutesEnabled } from "../../../transport/feature-flags.js";

export function normalizePickupLabel(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function cellHasValue(value) {
  return value !== undefined && value !== null && String(value).trim() !== "";
}

/**
 * @param {import("@prisma/client").Prisma.TransactionClient | import("@prisma/client").PrismaClient} db
 */
export async function loadPickupPointsByName(db, tenantId) {
  const points = await db.pickupPoint.findMany({
    where: { tenantId, isActive: true },
    select: { id: true, name: true },
  });
  const byName = new Map();
  for (const point of points) {
    const key = normalizePickupLabel(point.name);
    if (!key) continue;
    const existing = byName.get(key) || [];
    existing.push(point);
    byName.set(key, existing);
  }
  return byName;
}

export function resolvePickupPointId(byName, label) {
  if (!cellHasValue(label)) return { id: null };
  const matches = byName.get(normalizePickupLabel(label)) || [];
  if (matches.length === 1) return { id: matches[0].id };
  if (matches.length === 0) {
    return { error: `Unknown pickup point "${String(label).trim()}". Create it under Transportation → Pickup Points first.` };
  }
  return { error: `Pickup point "${String(label).trim()}" matches more than one stop. Use the exact pickup name.` };
}

async function findActiveEnrollment(db, tenantId, studentId) {
  const activeYear = await db.academicYear.findFirst({
    where: { tenantId, status: "active" },
    select: { id: true },
  });
  return db.studentEnrollment.findFirst({
    where: {
      tenantId,
      studentId,
      status: "active",
      ...(activeYear?.id ? { academicYearId: activeYear.id } : {}),
    },
    select: { id: true, schoolTransportOptedIn: true },
  });
}

async function vehicleServesPickup(db, tenantId, vehicleId, pickupPointId) {
  if (!isTransportRoutesEnabled() || !vehicleId || !pickupPointId) return true;
  const stop = await db.transportRouteStop.findFirst({
    where: { tenantId, pickupPointId },
    select: { routeId: true },
  });
  if (!stop) return false;
  const attached = await db.transportRouteVehicle.findFirst({
    where: { tenantId, vehicleId, routeId: stop.routeId },
    select: { id: true },
  });
  return !!attached;
}

/**
 * Store pickup on the enrollment's transport assignment. Vehicle is left
 * unassigned unless an existing vehicle still serves the new stop.
 *
 * @param {import("@prisma/client").Prisma.TransactionClient | import("@prisma/client").PrismaClient} db
 */
export async function upsertOnboardPickupAssignment(db, { tenantId, studentId, enrollmentId, pickupPointId }) {
  if (!tenantId) return null;

  let enrollment = null;
  if (enrollmentId) {
    enrollment = await db.studentEnrollment.findFirst({
      where: { id: enrollmentId, tenantId },
      select: { id: true, schoolTransportOptedIn: true },
    });
  } else if (studentId) {
    enrollment = await findActiveEnrollment(db, tenantId, studentId);
  }
  if (!enrollment) throw new Error("Student enrollment not found.");
  if (!enrollment.schoolTransportOptedIn) {
    throw new Error("This student has not opted into school transport.");
  }

  const nextPickupId = pickupPointId || null;
  const existing = await db.studentTransportAssignment.findFirst({
    where: { tenantId, enrollmentId: enrollment.id },
  });

  if (!nextPickupId) {
    if (!existing) return null;
    return db.studentTransportAssignment.update({
      where: { id: existing.id },
      data: { isActive: false, vehicleId: null },
    });
  }

  const pickup = await db.pickupPoint.findFirst({
    where: { id: nextPickupId, tenantId },
    select: { id: true },
  });
  if (!pickup) throw new Error("Pickup point not found.");

  const keepVehicle =
    existing?.vehicleId &&
    (await vehicleServesPickup(db, tenantId, existing.vehicleId, nextPickupId))
      ? existing.vehicleId
      : null;

  if (existing) {
    return db.studentTransportAssignment.update({
      where: { id: existing.id },
      data: {
        pickupPointId: nextPickupId,
        vehicleId: keepVehicle,
        isActive: true,
      },
    });
  }

  return db.studentTransportAssignment.create({
    data: {
      tenantId,
      enrollmentId: enrollment.id,
      pickupPointId: nextPickupId,
      vehicleId: null,
      isActive: true,
    },
  });
}

/**
 * @param {import("@prisma/client").Prisma.TransactionClient | import("@prisma/client").PrismaClient} db
 */
export async function getEnrollmentPickupPointId(db, { tenantId, enrollmentId }) {
  if (!tenantId || !enrollmentId) return null;
  const assignment = await db.studentTransportAssignment.findFirst({
    where: { tenantId, enrollmentId, isActive: true },
    select: { pickupPointId: true },
    orderBy: { createdAt: "desc" },
  });
  return assignment?.pickupPointId || null;
}
