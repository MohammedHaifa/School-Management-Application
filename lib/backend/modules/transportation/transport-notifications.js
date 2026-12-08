/**
 * Transport delay notifications.
 * Call when vehicle/route is marked delayed (status update or explicit delay API).
 */
import { prisma } from "../../lib/prisma.js";
import { notificationDispatch } from "../communication/notification-dispatch.service.js";
import { notificationRecipients } from "../communication/notification-recipients.service.js";
import { NOTIFICATION_EVENTS } from "../communication/event-catalog.js";

/**
 * Notify parents of students assigned to a vehicle when it is delayed.
 *
 * @param {object} params
 * @param {string} params.tenantId
 * @param {string} params.vehicleId
 * @param {string} [params.routeLabel]
 * @param {string|number} [params.delayMinutes]
 * @param {string} [params.remarks]
 */
export async function notifyBusDelayed({
  tenantId,
  vehicleId,
  routeLabel,
  delayMinutes,
  remarks,
}) {
  if (!tenantId || !vehicleId) return { fired: false };

  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, tenantId },
    select: { id: true, registrationNumber: true, name: true },
  });
  if (!vehicle) return { fired: false, reason: "no_vehicle" };

  const assignments = await prisma.studentTransportAssignment.findMany({
    where: { tenantId, vehicleId, isActive: true },
    select: { enrollment: { select: { studentId: true } } },
  });
  const studentIds = [
    ...new Set(assignments.map((a) => a.enrollment?.studentId).filter(Boolean)),
  ];

  if (!studentIds.length) return { fired: false, reason: "no_students" };

  const userIds = [];
  for (const sid of studentIds) {
    const parents = await notificationRecipients.parentsForStudent(sid, tenantId);
    userIds.push(...parents);
  }
  const unique = [...new Set(userIds)];
  if (!unique.length) return { fired: false, reason: "no_parents" };

  const label =
    routeLabel ||
    vehicle.name ||
    vehicle.registrationNumber ||
    "School bus";

  return notificationDispatch.notify({
    module: "transport",
    event: NOTIFICATION_EVENTS.TRANSPORT_BUS_DELAYED,
    tenantId,
    userIds: unique,
    entityType: "vehicle",
    entityId: vehicleId,
    payload: {
      routeLabel: label,
      delayLabel: delayMinutes != null ? ` by ~${delayMinutes} min` : "",
      remarksSuffix: remarks ? ` ${remarks}` : "",
    },
  });
}

export default { notifyBusDelayed };
