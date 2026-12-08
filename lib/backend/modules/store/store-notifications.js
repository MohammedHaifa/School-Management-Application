/**
 * Store order lifecycle → parent notifications.
 */
import { prisma } from "../../lib/prisma.js";
import { notificationDispatch } from "../communication/notification-dispatch.service.js";
import { notificationRecipients } from "../communication/notification-recipients.service.js";
import { NOTIFICATION_EVENTS } from "../communication/event-catalog.js";

function money(n) {
  const v = Number(n);
  if (Number.isNaN(v)) return "0";
  return v.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function studentNameFromOrder(order) {
  const s = order?.enrollment?.student;
  if (s) return `${s.firstName || ""} ${s.lastName || ""}`.trim();
  return order?.customerName || "your child";
}

async function parentsForOrder(order, tenantId) {
  const studentId = order?.enrollment?.student?.id || order?.enrollment?.studentId;
  if (studentId) {
    return notificationRecipients.parentsForStudent(studentId, tenantId);
  }
  return [];
}

export async function notifyStoreOrderConfirmed(order, tenantId) {
  if (!order || !tenantId) return { fired: false };

  let full = order;
  if (!order.enrollment && order.id) {
    full = await prisma.storeOrder.findFirst({
      where: { id: order.id, tenantId },
      include: {
        enrollment: { include: { student: true } },
        items: { include: { pendingItems: true } },
      },
    });
  }

  const userIds = await parentsForOrder(full, tenantId);
  if (!userIds.length) return { fired: false, reason: "no_parents" };

  const pendingCount = (full.items || []).reduce(
    (n, it) => n + (it.pendingItems?.filter((p) => p.status === "pending").length || 0),
    0
  );
  const orderLabel = full.orderNumber || full.id?.slice(0, 8) || "order";

  return notificationDispatch.notify({
    module: "store",
    event: NOTIFICATION_EVENTS.STORE_ORDER_CONFIRMED,
    tenantId,
    userIds,
    entityType: "store_order",
    entityId: full.id,
    payload: {
      orderLabel,
      studentName: studentNameFromOrder(full),
      totalAmount: money(full.totalAmount),
      pendingLabel:
        pendingCount > 0
          ? ` ${pendingCount} item(s) are pending stock and will be ready later.`
          : "",
      status: full.status,
    },
  });
}

export async function notifyStoreReadyForCollect(pendingItem, tenantId) {
  if (!pendingItem || !tenantId) return { fired: false };

  let item = pendingItem;
  if (!pendingItem.orderItem?.order && pendingItem.id) {
    item = await prisma.storePendingItem.findFirst({
      where: { id: pendingItem.id, tenantId },
      include: {
        orderItem: {
          include: {
            order: {
              include: { enrollment: { include: { student: true } } },
            },
          },
        },
      },
    });
  }

  const order = item?.orderItem?.order;
  const userIds = await parentsForOrder(order, tenantId);
  if (!userIds.length) return { fired: false, reason: "no_parents" };

  return notificationDispatch.notify({
    module: "store",
    event: NOTIFICATION_EVENTS.STORE_READY_FOR_COLLECT,
    tenantId,
    userIds,
    entityType: "store_pending_item",
    entityId: item.id,
    payload: {
      productName: item.productName || "Item",
      quantity: item.quantity || 1,
      studentName: studentNameFromOrder(order),
      orderLabel: order?.id?.slice(0, 8) || "",
    },
  });
}

export default {
  notifyStoreOrderConfirmed,
  notifyStoreReadyForCollect,
};
