/**
 * Attendance → parent notifications (Phase 1).
 * student_absent only when no approved leave covers the session.
 */
import { prisma } from "../../lib/prisma.js";
import { notificationDispatch } from "../communication/notification-dispatch.service.js";
import { notificationRecipients } from "../communication/notification-recipients.service.js";
import {
  findApprovedLeaveForEnrollment,
} from "../leave/leave-attendance.sync.js";
import {
  NOTIFICATION_MODULES,
  NOTIFICATION_EVENTS,
} from "../communication/event-catalog.js";

/**
 * Notify parents when a student is marked absent (suppress if approved leave).
 *
 * @param {Object} params
 * @param {string} params.tenantId
 * @param {string} params.sessionId
 * @param {string} params.enrollmentId
 * @param {string} params.status — final mark status after leave coerce
 */
export async function notifyIfStudentAbsent({
  tenantId,
  sessionId,
  enrollmentId,
  status,
}) {
  if (!tenantId || !sessionId || !enrollmentId) return { fired: false };
  if (status !== "absent") return { fired: false, reason: "not_absent" };

  const session = await prisma.attendanceSession.findFirst({
    where: { id: sessionId, tenantId },
    include: {
      attendanceType: { select: { id: true, name: true, category: true } },
    },
  });
  if (!session) return { fired: false, reason: "no_session" };

  // Suppress if approved leave covers this session
  const leave = await findApprovedLeaveForEnrollment(
    tenantId,
    enrollmentId,
    session.date,
    session
  );
  if (leave) {
    return { fired: false, reason: "approved_leave", leaveId: leave.id };
  }

  const enrollment = await prisma.studentEnrollment.findFirst({
    where: { id: enrollmentId, tenantId },
    select: {
      id: true,
      studentId: true,
      sectionId: true,
      student: { select: { firstName: true, lastName: true } },
    },
  });
  if (!enrollment) return { fired: false, reason: "no_enrollment" };

  const userIds = await notificationRecipients.parentsForStudent(
    enrollment.studentId,
    tenantId
  );
  if (!userIds.length) return { fired: false, reason: "no_parents" };

  const studentName = `${enrollment.student?.firstName || ""} ${enrollment.student?.lastName || ""}`.trim() || "Your child";
  const date = session.date
    ? new Date(session.date).toISOString().slice(0, 10)
    : "";
  const typeName = session.attendanceType?.name;
  const sessionLabel = typeName ? ` (${typeName})` : "";

  return notificationDispatch.notify({
    module: NOTIFICATION_MODULES.ATTENDANCE,
    event: NOTIFICATION_EVENTS.STUDENT_ABSENT,
    tenantId,
    userIds,
    entityType: "attendance_session",
    entityId: sessionId,
    payload: {
      studentName,
      date,
      sessionLabel,
      enrollmentId,
      studentId: enrollment.studentId,
      sectionId: enrollment.sectionId,
      attendanceType: typeName || "",
      entityType: "attendance_mark",
      entityId: enrollmentId,
    },
  });
}

/**
 * Batch: after bulk mark / markAttendance, notify for absents.
 */
export async function notifyAbsentsForMarks(tenantId, sessionId, marks) {
  if (!Array.isArray(marks) || !marks.length) return [];
  const results = [];
  for (const m of marks) {
    if (!m?.enrollmentId) continue;
    const status = m.status;
    if (status !== "absent") continue;
    try {
      const r = await notifyIfStudentAbsent({
        tenantId,
        sessionId,
        enrollmentId: m.enrollmentId,
        status,
      });
      results.push(r);
    } catch {
      // non-fatal
    }
  }
  return results;
}

export default {
  notifyIfStudentAbsent,
  notifyAbsentsForMarks,
};
