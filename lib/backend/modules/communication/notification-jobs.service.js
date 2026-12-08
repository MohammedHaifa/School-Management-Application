/**
 * Unified notification jobs (leave pending, fees overdue, exam reminder).
 */
import { notifyPendingLeaveReminders } from "../leave/leave-notifications.js";
import { notifyOverdueFeeBalances } from "../fees/fee-notifications.js";
import { notifyUpcomingExamReminders } from "../exams/exam-notifications.js";
import { notifyOverdueLibraryBooks } from "../library/library-notifications.js";
import { ensureNotificationDefaults } from "./notification-defaults.seed.js";
import logger from "../../utils/logger.js";

/**
 * @param {string} tenantId
 * @param {{ jobs?: string[] }} [opts]
 */
export async function runNotificationJobs(tenantId, opts = {}) {
  if (!tenantId) throw new Error("tenantId is required");

  await ensureNotificationDefaults(tenantId);

  const want = new Set(
    opts.jobs?.length
      ? opts.jobs
      : ["leave_pending", "fee_overdue", "exam_reminder", "library_overdue"]
  );

  const results = {};

  if (want.has("leave_pending")) {
    try {
      results.leave_pending = await notifyPendingLeaveReminders(tenantId, 24);
    } catch (e) {
      results.leave_pending = { error: e.message };
      logger.error?.(`leave_pending job: ${e.message}`);
    }
  }

  if (want.has("fee_overdue")) {
    try {
      results.fee_overdue = await notifyOverdueFeeBalances(tenantId);
    } catch (e) {
      results.fee_overdue = { error: e.message };
      logger.error?.(`fee_overdue job: ${e.message}`);
    }
  }

  if (want.has("exam_reminder")) {
    try {
      results.exam_reminder = await notifyUpcomingExamReminders(tenantId, 3);
    } catch (e) {
      results.exam_reminder = { error: e.message };
      logger.error?.(`exam_reminder job: ${e.message}`);
    }
  }

  if (want.has("library_overdue")) {
    try {
      results.library_overdue = await notifyOverdueLibraryBooks(tenantId);
    } catch (e) {
      results.library_overdue = { error: e.message };
      logger.error?.(`library_overdue job: ${e.message}`);
    }
  }

  return {
    tenantId,
    ranAt: new Date().toISOString(),
    results,
  };
}

export default { runNotificationJobs };
