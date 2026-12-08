/**
 * Domain-facing notification dispatch.
 * Ensures defaults, resolves cooldown, and calls automationEngine.
 */
import { prisma } from "../../lib/prisma.js";
import { automationEngine } from "./automation.service.js";
import { ensureNotificationDefaults } from "./notification-defaults.seed.js";
import logger from "../../utils/logger.js";

class NotificationDispatchService {
  /**
   * @param {Object} params
   * @param {string} params.module
   * @param {string} params.event
   * @param {string} params.tenantId
   * @param {Object} [params.payload]
   * @param {string[]} [params.userIds] — explicit recipients (preferred)
   * @param {string} [params.entityType]
   * @param {string} [params.entityId]
   */
  async notify({
    module,
    event,
    tenantId,
    payload = {},
    userIds = [],
    entityType = null,
    entityId = null,
  }) {
    if (!module || !event || !tenantId) {
      return { fired: false, reason: "missing_params" };
    }

    try {
      const { findModuleByNotification } = await import("../../../modules/product-modules.js");
      const { isModuleEnabled } = await import("../entitlements/entitlements.service.js");
      const productModule = findModuleByNotification(module);
      if (productModule && !(await isModuleEnabled(tenantId, productModule.key))) {
        return { fired: false, reason: "module_not_entitled" };
      }
    } catch {
      // catalog/lookup failure must not block dispatch
    }

    try {
      await ensureNotificationDefaults(tenantId);

      const ids = [...new Set((userIds || []).filter(Boolean))];
      if (!ids.length && !payload.audience) {
        return { fired: false, reason: "no_recipients" };
      }

      // Cooldown: skip users notified for same module+event recently
      const rule = await prisma.automationRule.findFirst({
        where: { tenantId, sourceModule: module, event, isEnabled: true },
      });
      if (!rule) {
        return { fired: false, reason: "no_rule" };
      }

      let recipients = ids;
      if (rule.cooldownMinutes && recipients.length) {
        const since = new Date(Date.now() - rule.cooldownMinutes * 60 * 1000);
        const recent = await prisma.communicationRecipient.findMany({
          where: {
            tenantId,
            userId: { in: recipients },
            createdAt: { gte: since },
            communication: {
              sourceModule: module,
              sourceEvent: event,
            },
          },
          select: { userId: true },
        });
        const cooled = new Set(recent.map((r) => r.userId));
        recipients = recipients.filter((id) => !cooled.has(id));
        if (!recipients.length && ids.length) {
          return { fired: false, reason: "cooldown" };
        }
      }

      const audience =
        payload.audience ||
        (recipients.length
          ? { targetUserIds: recipients.map((userId) => ({ userId })) }
          : null);

      if (!audience) {
        return { fired: false, reason: "no_audience" };
      }

      const result = await automationEngine.handleEvent({
        module,
        event,
        tenantId,
        payload: {
          ...payload,
          audience,
          entityType: entityType || payload.entityType || module,
          entityId: entityId || payload.entityId || null,
        },
      });

      return result;
    } catch (err) {
      // Never break domain flows (leave/attendance) on notify failure
      logger.error?.(
        `Notification dispatch failed [${module}.${event}]: ${err.message}`
      ) || console.error("Notification dispatch failed", module, event, err);
      return { fired: false, reason: "error", error: err.message };
    }
  }
}

export const notificationDispatch = new NotificationDispatchService();
export default notificationDispatch;
