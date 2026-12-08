import webPushModule from "web-push";

const webpush = webPushModule.default ?? webPushModule;
import { ChannelProvider } from "./provider.interface.js";
import {
  deletePushSubscriptionByEndpoint,
  getVapidPrivateKey,
  getVapidPublicKey,
  getVapidSubject,
  isWebPushConfigured,
  listPushSubscriptions,
} from "../push.service.js";

let vapidReady = false;

function ensureVapid() {
  if (vapidReady) return true;
  if (!isWebPushConfigured()) return false;
  webpush.setVapidDetails(getVapidSubject(), getVapidPublicKey(), getVapidPrivateKey());
  vapidReady = true;
  return true;
}

/**
 * Web Push to installed PWAs / desktop Chrome.
 * Subscriptions are stored per user+device after the client grants permission.
 */
export class PushProvider extends ChannelProvider {
  isEnabled() {
    return isWebPushConfigured();
  }

  async send(recipient, message, metadata = {}) {
    if (!ensureVapid()) {
      return { status: "skipped", reason: "Web Push is not configured (VAPID keys)" };
    }
    if (!recipient?.userId || !metadata?.tenantId) {
      return { status: "failed", reason: "Missing user or tenant for push" };
    }

    const subscriptions = await listPushSubscriptions(metadata.tenantId, recipient.userId);
    if (!subscriptions.length) {
      return { status: "skipped", reason: "Recipient has no push subscription" };
    }

    const payload = JSON.stringify({
      title: message.title || "EduX",
      body: message.body || "",
      url: metadata.url || message.actionButton?.link || "/",
      tag: metadata.communicationId || "edzul",
    });

    let sent = 0;
    let lastId = null;
    const errors = [];

    await Promise.all(
      subscriptions.map(async (sub) => {
        try {
          const result = await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            payload,
          );
          sent += 1;
          lastId = result?.headers?.location || `web-push-${sub.id}`;
        } catch (error) {
          const statusCode = error?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            await deletePushSubscriptionByEndpoint(sub.endpoint);
            return;
          }
          errors.push(error?.message || String(error));
        }
      }),
    );

    if (sent > 0) {
      return { status: "sent", providerMessageId: lastId };
    }
    if (errors.length) {
      return { status: "failed", reason: errors[0] };
    }
    return { status: "skipped", reason: "No active push subscription" };
  }

  async getDeliveryStatus(_providerMessageId) {
    if (!this.isEnabled()) return { status: "unknown" };
    return { status: "sent" };
  }
}
