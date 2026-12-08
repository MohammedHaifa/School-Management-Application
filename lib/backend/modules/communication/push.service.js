import { prisma } from "../../lib/prisma.js";

export function getVapidPublicKey() {
  return process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";
}

export function getVapidPrivateKey() {
  return process.env.VAPID_PRIVATE_KEY || "";
}

export function getVapidSubject() {
  return process.env.VAPID_SUBJECT || "mailto:notifications@edzul.com";
}

export function isWebPushConfigured() {
  return Boolean(getVapidPublicKey() && getVapidPrivateKey());
}

export async function upsertPushSubscription({ tenantId, userId, endpoint, p256dh, auth, userAgent }) {
  if (!tenantId || !userId) throw new Error("Authentication required.");
  if (!endpoint || !p256dh || !auth) throw new Error("Invalid push subscription.");

  return prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { tenantId, userId, endpoint, p256dh, auth, userAgent: userAgent || null },
    update: { tenantId, userId, p256dh, auth, userAgent: userAgent || null },
  });
}

export async function deletePushSubscription({ tenantId, userId, endpoint }) {
  if (!tenantId || !userId) throw new Error("Authentication required.");
  if (!endpoint) throw new Error("endpoint is required.");

  const existing = await prisma.pushSubscription.findFirst({
    where: { tenantId, userId, endpoint },
    select: { id: true },
  });
  if (!existing) return { deleted: false };

  await prisma.pushSubscription.delete({ where: { id: existing.id } });
  return { deleted: true };
}

export async function listPushSubscriptions(tenantId, userId) {
  return prisma.pushSubscription.findMany({
    where: { tenantId, userId },
  });
}

export async function deletePushSubscriptionByEndpoint(endpoint) {
  if (!endpoint) return;
  await prisma.pushSubscription.deleteMany({ where: { endpoint } });
}
