/**
 * Fee → parent notifications (Phase 2).
 */
import { prisma } from "../../lib/prisma.js";
import { computeBalance, findOverdueTerm, findNextDueDate, collectionStatus } from "./fee-totals.js";
import { notificationDispatch } from "../communication/notification-dispatch.service.js";
import { notificationRecipients } from "../communication/notification-recipients.service.js";
import {
  NOTIFICATION_MODULES,
  NOTIFICATION_EVENTS,
} from "../communication/event-catalog.js";

function money(n) {
  const v = Number(n);
  if (Number.isNaN(v)) return "0";
  return v.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function dateLabel(d) {
  if (!d) return "";
  try {
    return new Date(d).toISOString().slice(0, 10);
  } catch {
    return String(d).slice(0, 10);
  }
}

/**
 * After fee payment is recorded — notify parents.
 * @param {object} payment — mapped or prisma payment with studentFee.enrollment.student
 */
export async function notifyFeePaymentReceived(payment, tenantId) {
  if (!payment || !tenantId) return { fired: false };

  const student =
    payment.studentFee?.enrollment?.student ||
    payment.studentFee?.enrollment?.student;
  const studentId =
    student?.id ||
    payment.studentFee?.enrollment?.studentId ||
    null;

  // Load student if missing
  let studentName = student
    ? `${student.firstName || ""} ${student.lastName || ""}`.trim()
    : "";
  let resolvedStudentId = studentId;

  if (!resolvedStudentId && payment.studentFeeId) {
    const sf = await prisma.studentFee.findFirst({
      where: { id: payment.studentFeeId, tenantId },
      include: {
        enrollment: {
          select: {
            studentId: true,
            student: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    });
    resolvedStudentId = sf?.enrollment?.studentId || sf?.enrollment?.student?.id;
    if (sf?.enrollment?.student) {
      studentName = `${sf.enrollment.student.firstName || ""} ${sf.enrollment.student.lastName || ""}`.trim();
    }
  }

  if (!resolvedStudentId) return { fired: false, reason: "no_student" };

  const userIds = await notificationRecipients.parentsForStudent(
    resolvedStudentId,
    tenantId
  );
  if (!userIds.length) return { fired: false, reason: "no_parents" };

  const termName = payment.term?.name;
  const method = payment.paymentMethod;

  return notificationDispatch.notify({
    module: NOTIFICATION_MODULES.FEE,
    event: NOTIFICATION_EVENTS.FEE_PAYMENT_RECEIVED,
    tenantId,
    userIds,
    entityType: "fee_payment",
    entityId: payment.id,
    payload: {
      studentName: studentName || "your child",
      amount: money(payment.amountPaid),
      paymentDate: dateLabel(payment.paymentDate || new Date()),
      termLabel: termName ? ` (${termName})` : "",
      methodLabel: method ? ` Method: ${method}.` : "",
      studentId: resolvedStudentId,
    },
  });
}

/**
 * Scan student fees with positive balance past the earliest overdue term due date.
 * Uses rule cooldown (default 1440m) so daily scans do not spam.
 */
const INTIMATION_MESSAGES = {
  no_student: "Student record is missing for this fee.",
  no_parents: "No parent account is linked to this student.",
  no_balance: "This student has no outstanding fee.",
  cooldown: "A due reminder was already sent to the parent today.",
  no_rule: "Fee reminder notifications are not set up. Enable them under Communications → Automation.",
  no_recipients: "No parent recipients were found.",
};

export async function sendDueIntimationForStudentFee(studentFeeId, tenantId) {
  if (!studentFeeId || !tenantId) {
    throw new Error("Student fee is required.");
  }

  const studentFee = await prisma.studentFee.findFirst({
    where: { id: studentFeeId, tenantId },
    include: {
      payments: { select: { amountPaid: true, status: true, refunds: { select: { amount: true } } } },
      enrollment: {
        select: {
          id: true,
          studentId: true,
          academicYearId: true,
          student: { select: { id: true, firstName: true, lastName: true } },
          section: {
            select: {
              sectionFees: {
                select: {
                  academicYearId: true,
                  terms: { select: { id: true, name: true, dueDate: true } },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!studentFee) throw new Error("Student fee not found.");

  const balance = computeBalance(studentFee.totalNegotiatedFee, studentFee.payments);
  const yearId = studentFee.enrollment?.academicYearId;
  const overdueTerm = findOverdueTerm(studentFee.enrollment?.section?.sectionFees, yearId);
  const nextDue = findNextDueDate(studentFee.enrollment?.section?.sectionFees, yearId);
  const status = collectionStatus(balance, overdueTerm);
  if (status === "paid") {
    const error = new Error(INTIMATION_MESSAGES.no_balance);
    error.code = "no_balance";
    throw error;
  }

  const student = studentFee.enrollment?.student;
  const studentId = studentFee.enrollment?.studentId || student?.id;
  if (!studentId) {
    const error = new Error(INTIMATION_MESSAGES.no_student);
    error.code = "no_student";
    throw error;
  }

  const userIds = await notificationRecipients.parentsForStudent(studentId, tenantId);
  if (!userIds.length) {
    const error = new Error(INTIMATION_MESSAGES.no_parents);
    error.code = "no_parents";
    throw error;
  }

  const studentName = student
    ? `${student.firstName || ""} ${student.lastName || ""}`.trim()
    : "your child";
  const term = overdueTerm || (nextDue
    ? { name: null, dueDate: nextDue }
    : null);
  const event =
    status === "overdue"
      ? NOTIFICATION_EVENTS.FEE_PAYMENT_OVERDUE
      : NOTIFICATION_EVENTS.FEE_DUE_REMINDER;

  const result = await notificationDispatch.notify({
    module: NOTIFICATION_MODULES.FEE,
    event,
    tenantId,
    userIds,
    entityType: "student_fee",
    entityId: studentFee.id,
    payload: {
      studentName,
      balance: money(balance),
      termLabel: term?.name ? ` (${term.name})` : "",
      dueDate: dateLabel(term?.dueDate),
      dueDateLabel: term?.dueDate ? ` by ${dateLabel(term.dueDate)}` : "",
      studentId,
    },
  });

  if (result?.fired) {
    return {
      fired: true,
      status,
      studentName,
      parentCount: userIds.length,
      message: `Due intimation sent to ${userIds.length === 1 ? "the parent" : `${userIds.length} parents`} of ${studentName}.`,
    };
  }

  const reason = result?.reason || "error";
  const message = INTIMATION_MESSAGES[reason] || result?.error || "Could not send due intimation.";
  return { fired: false, reason, studentName, parentCount: userIds.length, message };
}

export async function notifyOverdueFeeBalances(tenantId) {
  if (!tenantId) return { fired: 0 };

  const now = new Date();
  const studentFees = await prisma.studentFee.findMany({
    where: { tenantId },
    include: {
      payments: { select: { amountPaid: true, status: true, refunds: { select: { amount: true } } } },
      enrollment: {
        select: {
          id: true,
          studentId: true,
          academicYearId: true,
          student: { select: { id: true, firstName: true, lastName: true } },
          section: {
            select: {
              sectionFees: {
                select: {
                  academicYearId: true,
                  terms: { select: { id: true, name: true, dueDate: true } },
                },
              },
            },
          },
        },
      },
    },
    take: 500,
  });

  let fired = 0;
  for (const sf of studentFees) {
    const balance = computeBalance(sf.totalNegotiatedFee, sf.payments);
    if (balance <= 0) continue;

    const yearId = sf.enrollment?.academicYearId;
    let overdueTerm = null;
    for (const sectionFee of sf.enrollment?.section?.sectionFees || []) {
      if (yearId && sectionFee.academicYearId && sectionFee.academicYearId !== yearId) continue;
      for (const term of sectionFee.terms || []) {
        if (term.dueDate && new Date(term.dueDate) < now) {
          if (
            !overdueTerm ||
            new Date(term.dueDate) > new Date(overdueTerm.dueDate)
          ) {
            overdueTerm = term;
          }
        }
      }
    }
    if (!overdueTerm) continue;

    const student = sf.enrollment?.student;
    const studentId = sf.enrollment?.studentId || student?.id;
    if (!studentId) continue;

    const userIds = await notificationRecipients.parentsForStudent(
      studentId,
      tenantId
    );
    if (!userIds.length) continue;

    const studentName = student
      ? `${student.firstName || ""} ${student.lastName || ""}`.trim()
      : "your child";

    const result = await notificationDispatch.notify({
      module: NOTIFICATION_MODULES.FEE,
      event: NOTIFICATION_EVENTS.FEE_PAYMENT_OVERDUE,
      tenantId,
      userIds,
      entityType: "student_fee",
      entityId: sf.id,
      payload: {
        studentName,
        balance: money(balance),
        termLabel: overdueTerm.name ? ` (${overdueTerm.name})` : "",
        dueDate: dateLabel(overdueTerm.dueDate),
        studentId,
      },
    });
    if (result?.fired) fired++;
  }

  return { fired, scanned: studentFees.length };
}

export default {
  notifyFeePaymentReceived,
  notifyOverdueFeeBalances,
  sendDueIntimationForStudentFee,
};
