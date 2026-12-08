/**
 * Exam / results → parent notifications (Phase 2).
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

/**
 * Parents of active students in the given sections.
 */
async function parentUserIdsForSections(sectionIds, tenantId) {
  if (!sectionIds?.length) return [];
  const enrollments = await prisma.studentEnrollment.findMany({
    where: {
      tenantId,
      sectionId: { in: sectionIds },
      status: "active",
    },
    select: { studentId: true },
  });
  const studentIds = [...new Set(enrollments.map((e) => e.studentId).filter(Boolean))];
  const all = [];
  for (const sid of studentIds) {
    const parents = await notificationRecipients.parentsForStudent(sid, tenantId);
    all.push(...parents);
  }
  return [...new Set(all)];
}

/**
 * Map section → student names for personalized messages (batched lightly).
 */
async function studentsInSections(sectionIds, tenantId) {
  if (!sectionIds?.length) return [];
  return prisma.studentEnrollment.findMany({
    where: { tenantId, sectionId: { in: sectionIds }, status: "active" },
    select: {
      studentId: true,
      student: { select: { id: true, firstName: true, lastName: true } },
    },
  });
}

/**
 * When exam status becomes published (or released) — notify parents (results available).
 */
export async function notifyResultsPublished(examId, tenantId, previousStatus) {
  const exam = await prisma.exam.findFirst({
    where: { id: examId, tenantId },
    include: {
      targetSections: { select: { sectionId: true } },
    },
  });
  if (!exam) return { fired: false, reason: "no_exam" };

  const released = ["published", "in_progress", "completed", "locked"];
  if (!released.includes(exam.status)) {
    return { fired: false, reason: "not_released" };
  }
  // Only fire when transitioning into a released status
  if (previousStatus && released.includes(previousStatus)) {
    return { fired: false, reason: "already_released" };
  }

  const sectionIds = exam.targetSections.map((t) => t.sectionId);
  if (!sectionIds.length) return { fired: false, reason: "no_sections" };

  const enrollments = await studentsInSections(sectionIds, tenantId);
  let fired = 0;

  for (const enr of enrollments) {
    const student = enr.student;
    if (!student) continue;
    const userIds = await notificationRecipients.parentsForStudent(
      student.id,
      tenantId
    );
    if (!userIds.length) continue;

    const studentName = `${student.firstName || ""} ${student.lastName || ""}`.trim();
    const result = await notificationDispatch.notify({
      module: NOTIFICATION_MODULES.RESULT,
      event: NOTIFICATION_EVENTS.RESULTS_PUBLISHED,
      tenantId,
      userIds,
      entityType: "exam",
      entityId: exam.id,
      payload: {
        examName: exam.name,
        studentName: studentName || "your child",
        examId: exam.id,
        studentId: student.id,
        startDate: dateLabel(exam.startDate),
        endDate: dateLabel(exam.endDate),
      },
    });
    if (result?.fired) fired++;
  }

  return { fired, students: enrollments.length };
}

/**
 * When a schedule is set to "scheduled" — notify parents of that section.
 */
export async function notifyExamScheduled(scheduleId, tenantId, previousStatus) {
  const schedule = await prisma.examSchedule.findFirst({
    where: { id: scheduleId, tenantId },
    include: {
      exam: { select: { id: true, name: true } },
      section: { select: { id: true, sectionName: true } },
    },
  });
  if (!schedule) return { fired: false, reason: "no_schedule" };

  if (schedule.status !== "scheduled") {
    return { fired: false, reason: "not_scheduled" };
  }
  if (previousStatus === "scheduled") {
    return { fired: false, reason: "already_scheduled" };
  }

  const examName = schedule.exam?.name || schedule.name;
  const sectionId = schedule.sectionId;
  const enrollments = await studentsInSections([sectionId], tenantId);
  let fired = 0;

  const dateRange =
    schedule.startDate && schedule.endDate
      ? ` (${dateLabel(schedule.startDate)} – ${dateLabel(schedule.endDate)})`
      : "";

  for (const enr of enrollments) {
    const student = enr.student;
    if (!student) continue;
    const userIds = await notificationRecipients.parentsForStudent(
      student.id,
      tenantId
    );
    if (!userIds.length) continue;

    const studentName = `${student.firstName || ""} ${student.lastName || ""}`.trim();
    const result = await notificationDispatch.notify({
      module: NOTIFICATION_MODULES.EXAM,
      event: NOTIFICATION_EVENTS.EXAM_SCHEDULED,
      tenantId,
      userIds,
      entityType: "exam_schedule",
      entityId: schedule.id,
      payload: {
        examName,
        studentName: studentName || "your child",
        dateRange,
        startDate: dateLabel(schedule.startDate),
        endDate: dateLabel(schedule.endDate),
        sectionName: schedule.section?.sectionName || "",
        studentId: student.id,
      },
    });
    if (result?.fired) fired++;
  }

  return { fired, students: enrollments.length };
}

/**
 * Remind parents about exams starting within the next `withinDays` days.
 * Safe to call periodically; rule cooldown prevents spam.
 */
export async function notifyUpcomingExamReminders(tenantId, withinDays = 3) {
  if (!tenantId) return { fired: 0 };

  const now = new Date();
  const until = new Date(now);
  until.setDate(until.getDate() + withinDays);

  const exams = await prisma.exam.findMany({
    where: {
      tenantId,
      status: { in: ["published", "in_progress"] },
      startDate: { gte: now, lte: until },
    },
    include: {
      targetSections: { select: { sectionId: true } },
    },
    take: 50,
  });

  let fired = 0;
  for (const exam of exams) {
    const sectionIds = exam.targetSections.map((t) => t.sectionId);
    const enrollments = await studentsInSections(sectionIds, tenantId);
    for (const enr of enrollments) {
      const student = enr.student;
      if (!student) continue;
      const userIds = await notificationRecipients.parentsForStudent(
        student.id,
        tenantId
      );
      if (!userIds.length) continue;
      const studentName = `${student.firstName || ""} ${student.lastName || ""}`.trim();
      const result = await notificationDispatch.notify({
        module: NOTIFICATION_MODULES.EXAM,
        event: NOTIFICATION_EVENTS.EXAM_REMINDER,
        tenantId,
        userIds,
        entityType: "exam",
        entityId: exam.id,
        payload: {
          examName: exam.name,
          studentName: studentName || "your child",
          startDate: dateLabel(exam.startDate),
          endDate: dateLabel(exam.endDate),
          studentId: student.id,
        },
      });
      if (result?.fired) fired++;
    }
  }

  return { fired, exams: exams.length };
}

export default {
  notifyResultsPublished,
  notifyExamScheduled,
  notifyUpcomingExamReminders,
  parentUserIdsForSections,
};
