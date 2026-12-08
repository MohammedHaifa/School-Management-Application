import responseHandler from "../../utils/responseHandler.js";
import logger from "../../utils/logger.js";
import {
  deletePushSubscription,
  getVapidPublicKey,
  isWebPushConfigured,
  upsertPushSubscription,
} from "./push.service.js";

function currentUserId(req) {
  return req.user?.id || req.user?.userId || req.userId || null;
}

class PushController {
  static async getVapidKey(req, res) {
    try {
      if (!req.tenantId || !currentUserId(req)) {
        return responseHandler(res, "fail", null, "Authentication required.");
      }
      if (!isWebPushConfigured()) {
        return responseHandler(res, "success", { configured: false, publicKey: null }, "Web Push is not configured.");
      }
      return responseHandler(
        res,
        "success",
        { configured: true, publicKey: getVapidPublicKey() },
        "VAPID public key retrieved.",
      );
    } catch (error) {
      logger.error(`Error reading VAPID key: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async subscribe(req, res) {
    try {
      const userId = currentUserId(req);
      if (!req.tenantId || !userId) {
        return responseHandler(res, "fail", null, "Authentication required.");
      }
      if (!isWebPushConfigured()) {
        return responseHandler(res, "fail", null, "Web Push is not configured.");
      }

      const subscription = req.body?.subscription || req.body;
      const endpoint = subscription?.endpoint;
      const keys = subscription?.keys || {};
      const saved = await upsertPushSubscription({
        tenantId: req.tenantId,
        userId,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        userAgent: req.headers?.["user-agent"] || null,
      });
      return responseHandler(res, "success", { id: saved.id }, "Push subscription saved.");
    } catch (error) {
      logger.error(`Error saving push subscription: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async unsubscribe(req, res) {
    try {
      const userId = currentUserId(req);
      if (!req.tenantId || !userId) {
        return responseHandler(res, "fail", null, "Authentication required.");
      }
      const endpoint = req.body?.endpoint || req.body?.subscription?.endpoint;
      const result = await deletePushSubscription({
        tenantId: req.tenantId,
        userId,
        endpoint,
      });
      return responseHandler(res, "success", result, "Push subscription removed.");
    } catch (error) {
      logger.error(`Error removing push subscription: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }
}

export default PushController;
