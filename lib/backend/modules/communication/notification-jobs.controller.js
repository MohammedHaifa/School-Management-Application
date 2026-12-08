import { runNotificationJobs } from "./notification-jobs.service.js";
import responseHandler from "../../utils/responseHandler.js";
import logger from "../../utils/logger.js";
import { prisma } from "../../lib/prisma.js";

/**
 * POST /api/communications/jobs/run
 * Body: { jobs?: string[], allTenants?: boolean }
 * Auth: x-jobs-secret === NOTIFICATION_JOBS_SECRET, or logged-in automation manager.
 */
class NotificationJobsController {
  static async runJobs(req, res) {
    try {
      const secret = process.env.NOTIFICATION_JOBS_SECRET;
      const headerSecret =
        req.headers?.["x-jobs-secret"] || req.headers?.["x-cron-secret"];
      const authorizedBySecret =
        !!(secret && headerSecret && headerSecret === secret);

      const userId = req.user?.id || req.user?.userId;
      if (!authorizedBySecret && !userId) {
        return responseHandler(
          res,
          "fail",
          null,
          "Unauthorized: provide x-jobs-secret or login as admin."
        );
      }

      const { jobs, allTenants } = req.body || {};

      if (allTenants && authorizedBySecret) {
        const tenants = await prisma.tenant.findMany({
          select: { id: true },
          take: 200,
        });
        const batch = [];
        for (const t of tenants) {
          batch.push(await runNotificationJobs(t.id, { jobs }));
        }
        return responseHandler(
          res,
          "success",
          { tenants: batch.length, batch },
          "Jobs ran for all tenants."
        );
      }

      const tenantId = req.tenantId || req.user?.tenantId;
      if (!tenantId) {
        return responseHandler(res, "fail", null, "tenantId is required.");
      }

      const result = await runNotificationJobs(tenantId, { jobs });
      return responseHandler(
        res,
        "success",
        result,
        "Notification jobs completed."
      );
    } catch (error) {
      logger.error(`Error running notification jobs: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }
}

export default NotificationJobsController;
