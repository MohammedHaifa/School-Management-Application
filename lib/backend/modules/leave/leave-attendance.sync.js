/**
 * Two-way sync between student leave requests and attendance marks.
 *
 * - On leave approve: mark existing sessions as leave for covered days
 * - On attendance mark: default absent → leave when approved leave covers the session
 * - On leave cancel: revert only marks written by this leave request
 */

import { prisma } from "../../lib/prisma.js";

export function leaveRemark(requestId) {
  return `Synced from leave request ${requestId}`;
}

export function cancelLeaveRemark(requestId) {
  return `Reverted from leave cancellation ${requestId}`;
}

/** Normalize any date-like value to YYYY-MM-DD (UTC date part). */
export function toDateKey(value) {
  if (!value) return null;
  if (typeof value === "string") {
    // already YYYY-MM-DD or ISO
    return value.slice(0, 10);
  }
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function startOfUtcDay(dateKey) {
  return new Date(`${dateKey}T00:00:00.000Z`);
}

/**
 * Which leave fraction applies on a calendar day within a leave request.
 * Middle days are always full_day.
 */
export function fractionForDay(leave, dateKey) {
  const start = toDateKey(leave.startDate);
  const end = toDateKey(leave.endDate);
  if (!start || !end || !dateKey) return null;
  if (dateKey < start || dateKey > end) return null;
  if (dateKey === start && dateKey === end) {
    // Single-day leave: prefer startFraction (end usually same)
    return leave.startFraction || leave.endFraction || "full_day";
  }
  if (dateKey === start) return leave.startFraction || "full_day";
  if (dateKey === end) return leave.endFraction || "full_day";
  return "full_day";
}

/**
 * Whether an attendance session falls under the leave fraction for that day.
 * Uses session.shift / type name heuristics for first_half / second_half.
 */
export function sessionCoveredByLeave(session, leave) {
  const dateKey = toDateKey(session.date);
  const fraction = fractionForDay(leave, dateKey);
  if (!fraction) return false;
  if (fraction === "full_day") return true;

  const label = [
    session.shift,
    session.attendanceType?.name,
    session.attendanceType?.category,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  // No shift/type hint → still cover (most schools use one daily session)
  if (!label.trim()) return true;

  const isFirst = /morning|am\b|first|1st|forenoon|shift\s*1|a\s*shift/.test(label);
  const isSecond = /afternoon|pm\b|second|2nd|evening|shift\s*2|b\s*shift/.test(label);

  if (fraction === "first_half") {
    if (isSecond && !isFirst) return false;
    return true;
  }
  if (fraction === "second_half") {
    if (isFirst && !isSecond) return false;
    return true;
  }
  return true;
}

/**
 * Resolve enrollment for a student leave request (active enrollment preferred).
 */
export async function resolveEnrollmentId(request, tenantId) {
  if (request.enrollmentId) return request.enrollmentId;
  if (!request.studentId) return null;

  const enrollment = await prisma.studentEnrollment.findFirst({
    where: { tenantId, studentId: request.studentId, status: "active" },
    orderBy: { joinedAt: "desc" },
    select: { id: true },
  });
  return enrollment?.id || null;
}

/**
 * Find approved student leave covering enrollment + date (and optional session).
 */
export async function findApprovedLeaveForEnrollment(tenantId, enrollmentId, date, session = null) {
  if (!tenantId || !enrollmentId || !date) return null;
  const dateKey = toDateKey(date);
  if (!dateKey) return null;
  const day = startOfUtcDay(dateKey);

  const leaves = await prisma.leaveRequest.findMany({
    where: {
      tenantId,
      enrollmentId,
      applicantType: "student",
      status: "approved",
      startDate: { lte: day },
      endDate: { gte: day },
      deletedAt: null,
    },
    orderBy: { updatedAt: "desc" },
  });

  if (!leaves.length) {
    // Fallback: match by studentId if enrollment link missing on older rows
    const enrollment = await prisma.studentEnrollment.findFirst({
      where: { id: enrollmentId, tenantId },
      select: { studentId: true },
    });
    if (enrollment?.studentId) {
      const byStudent = await prisma.leaveRequest.findMany({
        where: {
          tenantId,
          studentId: enrollment.studentId,
          applicantType: "student",
          status: "approved",
          startDate: { lte: day },
          endDate: { gte: day },
          deletedAt: null,
        },
        orderBy: { updatedAt: "desc" },
      });
      for (const leave of byStudent) {
        if (!session || sessionCoveredByLeave(session, leave)) return leave;
      }
    }
    return null;
  }

  for (const leave of leaves) {
    if (!session || sessionCoveredByLeave(session, leave)) return leave;
  }
  return null;
}

/**
 * Map enrollmentIds → approved leave for a session (bulk, one query).
 */
export async function mapApprovedLeavesForSession(tenantId, session, enrollmentIds) {
  const map = new Map();
  if (!session || !enrollmentIds?.length) return map;

  const dateKey = toDateKey(session.date);
  if (!dateKey) return map;
  const day = startOfUtcDay(dateKey);

  // Load enrollments → studentId so we can match leaves by enrollment or student
  const enrollments = await prisma.studentEnrollment.findMany({
    where: { tenantId, id: { in: enrollmentIds } },
    select: { id: true, studentId: true },
  });
  const studentToEnrollment = new Map();
  const studentIds = [];
  for (const e of enrollments) {
    if (e.studentId) {
      studentToEnrollment.set(e.studentId, e.id);
      studentIds.push(e.studentId);
    }
  }

  const orFilters = [{ enrollmentId: { in: enrollmentIds } }];
  if (studentIds.length) {
    orFilters.push({ studentId: { in: studentIds } });
  }

  const leaves = await prisma.leaveRequest.findMany({
    where: {
      tenantId,
      applicantType: "student",
      status: "approved",
      startDate: { lte: day },
      endDate: { gte: day },
      deletedAt: null,
      OR: orFilters,
    },
  });

  for (const leave of leaves) {
    if (!sessionCoveredByLeave(session, leave)) continue;
    let enrollmentId = leave.enrollmentId;
    if (enrollmentId && !enrollmentIds.includes(enrollmentId)) {
      // Leave points at a different enrollment — try student mapping
      enrollmentId = leave.studentId
        ? studentToEnrollment.get(leave.studentId) || null
        : null;
    }
    if (!enrollmentId && leave.studentId) {
      enrollmentId = studentToEnrollment.get(leave.studentId) || null;
    }
    if (enrollmentId && enrollmentIds.includes(enrollmentId) && !map.has(enrollmentId)) {
      map.set(enrollmentId, leave);
    }
  }

  return map;
}

/**
 * After leave is approved: upsert leave status on all existing sessions
 * for the student's section in the leave date range.
 */
export async function applyLeaveToAttendance(request, tenantId) {
  if (!request || request.applicantType !== "student") {
    return { updated: 0, created: 0 };
  }

  const enrollmentId = await resolveEnrollmentId(request, tenantId);
  if (!enrollmentId) return { updated: 0, created: 0, reason: "no_enrollment" };

  const enrollment = await prisma.studentEnrollment.findFirst({
    where: { id: enrollmentId, tenantId },
    select: { id: true, sectionId: true, studentId: true },
  });
  if (!enrollment?.sectionId) {
    return { updated: 0, created: 0, reason: "no_section" };
  }

  // Persist enrollmentId if leave was missing it
  if (!request.enrollmentId) {
    await prisma.leaveRequest.update({
      where: { id: request.id },
      data: { enrollmentId },
    });
  }

  const startKey = toDateKey(request.startDate);
  const endKey = toDateKey(request.endDate);
  if (!startKey || !endKey) return { updated: 0, created: 0, reason: "bad_dates" };

  const sessions = await prisma.attendanceSession.findMany({
    where: {
      tenantId,
      sectionId: enrollment.sectionId,
      date: {
        gte: startOfUtcDay(startKey),
        lte: startOfUtcDay(endKey),
      },
    },
    include: {
      attendanceType: { select: { id: true, name: true, category: true } },
    },
  });

  let created = 0;
  let updated = 0;
  const remark = leaveRemark(request.id);

  for (const session of sessions) {
    if (!sessionCoveredByLeave(session, request)) continue;

    const existing = await prisma.attendanceMark.findFirst({
      where: {
        tenantId,
        sessionId: session.id,
        enrollmentId,
      },
    });

    // Do not overwrite an intentional present / late / excused mark
    if (existing && ["present", "late", "excused"].includes(existing.status)) {
      continue;
    }

    if (existing) {
      if (existing.status !== "leave" || existing.remarks !== remark) {
        await prisma.attendanceMark.update({
          where: { id: existing.id },
          data: { status: "leave", remarks: remark },
        });
        updated++;
      }
    } else {
      await prisma.attendanceMark.create({
        data: {
          tenantId,
          sessionId: session.id,
          enrollmentId,
          status: "leave",
          remarks: remark,
        },
      });
      created++;
    }
  }

  return { updated, created, enrollmentId, sessionsConsidered: sessions.length };
}

/**
 * On leave cancel: revert only marks synced from this leave request.
 * Marks become absent (historical day was not attended); teachers can re-mark.
 */
export async function revertLeaveFromAttendance(request, tenantId) {
  if (!request || request.applicantType !== "student") {
    return { reverted: 0 };
  }

  const enrollmentId = await resolveEnrollmentId(request, tenantId);
  if (!enrollmentId) return { reverted: 0 };

  const startKey = toDateKey(request.startDate);
  const endKey = toDateKey(request.endDate);
  if (!startKey || !endKey) return { reverted: 0 };

  const remark = leaveRemark(request.id);
  const cancelRemark = cancelLeaveRemark(request.id);

  const marks = await prisma.attendanceMark.findMany({
    where: {
      tenantId,
      enrollmentId,
      status: "leave",
      session: {
        date: {
          gte: startOfUtcDay(startKey),
          lte: startOfUtcDay(endKey),
        },
      },
    },
  });

  let reverted = 0;
  for (const mark of marks) {
    // Prefer marks we wrote; also catch older remark formats
    const linked =
      mark.remarks === remark ||
      (mark.remarks && mark.remarks.includes(request.id));

    if (!linked) continue;

    await prisma.attendanceMark.update({
      where: { id: mark.id },
      data: {
        status: "absent",
        remarks: cancelRemark,
      },
    });
    reverted++;
  }

  return { reverted };
}

/**
 * When teacher marks attendance: if approved leave covers this session,
 * convert absent (or missing default) to leave.
 * Explicit present / late / excused / half_day are left as teacher override.
 */
export async function coerceMarkWithLeave(tenantId, session, enrollmentId, status, remarks) {
  if (!session || !enrollmentId) {
    return { status, remarks, coerced: false };
  }

  // Teacher override statuses — never force leave
  if (["present", "late", "excused", "half_day"].includes(status)) {
    return { status, remarks, coerced: false };
  }

  // leave already set
  if (status === "leave") {
    return { status, remarks, coerced: false };
  }

  const leave = await findApprovedLeaveForEnrollment(
    tenantId,
    enrollmentId,
    session.date,
    session
  );

  if (!leave) {
    return { status, remarks, coerced: false };
  }

  return {
    status: "leave",
    remarks: remarks || leaveRemark(leave.id),
    coerced: true,
    leaveId: leave.id,
  };
}

/**
 * After a session exists, mark all enrollments with approved leave as leave
 * for that session (if no present/late/excused mark already).
 */
export async function applyLeavesToSession(tenantId, sessionId) {
  const session = await prisma.attendanceSession.findFirst({
    where: { id: sessionId, tenantId },
    include: {
      attendanceType: { select: { id: true, name: true, category: true } },
    },
  });
  if (!session) return { applied: 0 };

  const enrollments = await prisma.studentEnrollment.findMany({
    where: {
      tenantId,
      sectionId: session.sectionId,
      status: "active",
    },
    select: { id: true },
  });
  const enrollmentIds = enrollments.map((e) => e.id);
  const leaveMap = await mapApprovedLeavesForSession(tenantId, session, enrollmentIds);

  let applied = 0;
  for (const [enrollmentId, leave] of leaveMap) {
    const existing = await prisma.attendanceMark.findFirst({
      where: { tenantId, sessionId: session.id, enrollmentId },
    });
    if (existing && ["present", "late", "excused"].includes(existing.status)) {
      continue;
    }
    const remark = leaveRemark(leave.id);
    if (existing) {
      if (existing.status !== "leave") {
        await prisma.attendanceMark.update({
          where: { id: existing.id },
          data: { status: "leave", remarks: remark },
        });
        applied++;
      }
    } else {
      await prisma.attendanceMark.create({
        data: {
          tenantId,
          sessionId: session.id,
          enrollmentId,
          status: "leave",
          remarks: remark,
        },
      });
      applied++;
    }
  }

  return { applied, leaveCount: leaveMap.size };
}

export default {
  leaveRemark,
  cancelLeaveRemark,
  toDateKey,
  fractionForDay,
  sessionCoveredByLeave,
  resolveEnrollmentId,
  findApprovedLeaveForEnrollment,
  mapApprovedLeavesForSession,
  applyLeaveToAttendance,
  revertLeaveFromAttendance,
  coerceMarkWithLeave,
  applyLeavesToSession,
};
