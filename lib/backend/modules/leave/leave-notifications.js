/**
 * Leave → notification event helpers (Phase 1).
 */
import { prisma } from "../../lib/prisma.js";
import { notificationDispatch } from "../communication/notification-dispatch.service.js";
import { notificationRecipients } from "../communication/notification-recipients.service.js";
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

async function loadLeaveContext(leaveRequestId, tenantId) {
  return prisma.leaveRequest.findFirst({
    where: { id: leaveRequestId, tenantId },
    include: {
      leaveCategory: { select: { id: true, name: true } },
      student: { select: { id: true, firstName: true, lastName: true } },
      employee: { select: { id: true, fullName: true, userId: true } },
      enrollment: { select: { id: true, sectionId: true } },
      approvals: { orderBy: { level: "asc" } },
    },
  });
}

function applicantName(req) {
  if (req.student) {
    return `${req.student.firstName || ""} ${req.student.lastName || ""}`.trim();
  }
  if (req.employee?.fullName) return req.employee.fullName;
  return "Applicant";
}

function basePayload(req, extra = {}) {
  return {
    leaveRequestId: req.id,
    applicantName: applicantName(req),
    leaveCategory: req.leaveCategory?.name || "Leave",
    startDate: dateLabel(req.startDate),
    endDate: dateLabel(req.endDate),
    reason: req.reason || "",
    applicantType: req.applicantType,
    status: req.status,
    entityType: "leave_request",
    entityId: req.id,
    ...extra,
  };
}

/**
 * After submit: if pending → notify current level approvers;
 * if auto-approved → notify outcome recipients.
 */
export async function notifyLeaveSubmitted(leaveRequestId, tenantId) {
  const req = await loadLeaveContext(leaveRequestId, tenantId);
  if (!req) return;

  if (req.status === "approved") {
    return notifyLeaveOutcome(req, tenantId, NOTIFICATION_EVENTS.LEAVE_APPROVED);
  }

  if (req.status === "pending" || req.status === "partially_approved") {
    const pending = (req.approvals || []).find((a) => a.status === "pending");
    if (!pending) return;
    const userIds = await notificationRecipients.leaveApproverRecipients(
      req,
      pending.approverRole,
      tenantId
    );
    return notificationDispatch.notify({
      module: NOTIFICATION_MODULES.LEAVE,
      event: NOTIFICATION_EVENTS.LEAVE_APPROVAL_REQUIRED,
      tenantId,
      userIds,
      entityType: "leave_request",
      entityId: req.id,
      payload: basePayload(req, {
        approverRole: pending.approverRole,
        level: pending.level,
      }),
    });
  }
}

/**
 * After approve level: next level or final approved.
 */
export async function notifyLeaveAfterApprove(leaveRequestId, tenantId, { allApproved, nextPending }) {
  const req = await loadLeaveContext(leaveRequestId, tenantId);
  if (!req) return;

  if (allApproved) {
    return notifyLeaveOutcome(req, tenantId, NOTIFICATION_EVENTS.LEAVE_APPROVED);
  }

  if (nextPending) {
    const userIds = await notificationRecipients.leaveApproverRecipients(
      req,
      nextPending.approverRole,
      tenantId
    );
    return notificationDispatch.notify({
      module: NOTIFICATION_MODULES.LEAVE,
      event: NOTIFICATION_EVENTS.LEAVE_APPROVAL_REQUIRED,
      tenantId,
      userIds,
      entityType: "leave_request",
      entityId: req.id,
      payload: basePayload(req, {
        approverRole: nextPending.approverRole,
        level: nextPending.level,
        status: "partially_approved",
      }),
    });
  }
}

export async function notifyLeaveRejected(leaveRequestId, tenantId, remarks) {
  const req = await loadLeaveContext(leaveRequestId, tenantId);
  if (!req) return;
  return notifyLeaveOutcome(req, tenantId, NOTIFICATION_EVENTS.LEAVE_REJECTED, remarks);
}

export async function notifyLeaveCancelled(leaveRequestId, tenantId, remarks) {
  const req = await loadLeaveContext(leaveRequestId, tenantId);
  if (!req) return;
  return notifyLeaveOutcome(req, tenantId, NOTIFICATION_EVENTS.LEAVE_CANCELLED, remarks);
}

export async function notifyLeaveWithdrawn(leaveRequestId, tenantId, remarks) {
  const req = await loadLeaveContext(leaveRequestId, tenantId);
  if (!req) return;
  // Notify pending approvers that request was withdrawn
  const pending = (req.approvals || []).filter((a) => a.status === "pending");
  const userIds = [];
  for (const p of pending) {
    const ids = await notificationRecipients.leaveApproverRecipients(
      req,
      p.approverRole,
      tenantId
    );
    userIds.push(...ids);
  }
  if (!userIds.length) return;
  return notificationDispatch.notify({
    module: NOTIFICATION_MODULES.LEAVE,
    event: NOTIFICATION_EVENTS.LEAVE_WITHDRAWN,
    tenantId,
    userIds,
    entityType: "leave_request",
    entityId: req.id,
    payload: basePayload(req, {
      remarksSuffix: remarks ? ` Reason: ${remarks}` : "",
    }),
  });
}

async function notifyLeaveOutcome(req, tenantId, event, remarks) {
  const userIds = await notificationRecipients.leaveOutcomeRecipients(req, tenantId);
  return notificationDispatch.notify({
    module: NOTIFICATION_MODULES.LEAVE,
    event,
    tenantId,
    userIds,
    entityType: "leave_request",
    entityId: req.id,
    payload: basePayload(req, {
      remarksSuffix: remarks ? ` Remarks: ${remarks}` : "",
    }),
  });
}

/**
 * Remind current-level approvers of leave still pending after `olderThanHours`.
 * Safe for cron; automation rule cooldown reduces spam.
 */
export async function notifyPendingLeaveReminders(tenantId, olderThanHours = 24) {
  if (!tenantId) return { fired: 0, scanned: 0 };

  const cutoff = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);
  // Prefer submittedAt; fall back to createdAt when submittedAt is null (legacy rows).
  const pending = await prisma.leaveRequest.findMany({
    where: {
      tenantId,
      status: { in: ["pending", "partially_approved"] },
      deletedAt: null,
      OR: [
        { submittedAt: { lte: cutoff } },
        { submittedAt: null, createdAt: { lte: cutoff } },
      ],
    },
    include: {
      leaveCategory: { select: { id: true, name: true } },
      student: { select: { id: true, firstName: true, lastName: true } },
      employee: { select: { id: true, fullName: true, userId: true } },
      enrollment: { select: { id: true, sectionId: true } },
      approvals: { orderBy: { level: "asc" } },
    },
    take: 100,
  });

  let fired = 0;
  for (const req of pending) {
    const step = (req.approvals || []).find((a) => a.status === "pending");
    if (!step) continue;

    const userIds = await notificationRecipients.leaveApproverRecipients(
      req,
      step.approverRole,
      tenantId
    );
    if (!userIds.length) continue;

    const result = await notificationDispatch.notify({
      module: NOTIFICATION_MODULES.LEAVE,
      event: NOTIFICATION_EVENTS.LEAVE_PENDING_REMINDER,
      tenantId,
      userIds,
      entityType: "leave_request",
      entityId: req.id,
      payload: basePayload(req, {
        approverRole: (step.approverRole || "approver").replace(/_/g, " "),
        level: step.level,
      }),
    });
    if (result?.fired) fired++;
  }

  return { fired, scanned: pending.length };
}

export async function notifyLowLeaveBalance({
  tenantId,
  employeeId,
  available,
  categoryName,
}) {
  const config = await prisma.tenantLeaveConfiguration.findUnique({
    where: { tenantId },
  });
  if (!config?.enableLowBalanceAlert) return;
  const threshold = config.lowBalanceAlertThreshold ?? 2;
  if (available > threshold) return;

  const userId = await notificationRecipients.employeeUserId(employeeId, tenantId);
  if (!userId) return;

  return notificationDispatch.notify({
    module: NOTIFICATION_MODULES.LEAVE,
    event: NOTIFICATION_EVENTS.LEAVE_LOW_BALANCE,
    tenantId,
    userIds: [userId],
    entityType: "employee",
    entityId: employeeId,
    payload: {
      available,
      threshold,
      leaveCategory: categoryName || "Leave",
    },
  });
}

export default {
  notifyLeaveSubmitted,
  notifyLeaveAfterApprove,
  notifyLeaveRejected,
  notifyLeaveCancelled,
  notifyLeaveWithdrawn,
  notifyPendingLeaveReminders,
};
