/**
 * Holiday → parent/staff notifications (Phase 3).
 */
import { prisma } from "../../lib/prisma.js";
import { notificationDispatch } from "../communication/notification-dispatch.service.js";
import {
  NOTIFICATION_MODULES,
  NOTIFICATION_EVENTS,
} from "../communication/event-catalog.js";

function dateLabel(d) {
  if (!d) return "";
  try {
    return new Date(d).toISOString().slice(0, 10);
  } catch {
    return String(d).slice(0, 10);
  }
}

/**
 * Notify active parent users (and optionally staff) about a new holiday.
 */
export async function notifyHolidayAnnounced(holiday, tenantId) {
  if (!holiday || !tenantId) return { fired: false };

  // Parents with linked user accounts
  const parents = await prisma.parent.findMany({
    where: {
      tenantId,
      deletedAt: null,
      userId: { not: null },
      status: { not: "inactive" },
    },
    select: { userId: true },
    take: 2000,
  });

  const userIds = [...new Set(parents.map((p) => p.userId).filter(Boolean))];
  if (!userIds.length) return { fired: false, reason: "no_parents" };

  return notificationDispatch.notify({
    module: NOTIFICATION_MODULES.HOLIDAY,
    event: NOTIFICATION_EVENTS.HOLIDAY_ANNOUNCED,
    tenantId,
    userIds,
    entityType: "holiday",
    entityId: holiday.id,
    payload: {
      holidayName: holiday.name,
      date: dateLabel(holiday.date),
      type: holiday.type || "school",
      remarksSuffix: holiday.remarks ? ` ${holiday.remarks}` : "",
    },
  });
}

export default { notifyHolidayAnnounced };
