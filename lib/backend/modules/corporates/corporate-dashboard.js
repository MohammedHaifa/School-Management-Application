/**
 * Master dashboard.
 * One row per linked campus per India calendar day stores money, strength, and exams.
 * A later request that day returns the row. Attendance is read on every request.
 * An older row from before this reading is measured once and saved back on the same day.
 */
import { prisma } from "../../lib/prisma.js";
import { money } from "../fees/fee-totals.js";
import { CorporateAccessError } from "./corporate-session.js";
import {
  attentionItems,
  countStaffAttendance,
  countStudentAttendance,
  examResult,
  feePosition,
  growthCount,
  indiaDate,
  indiaFeeMonthWindows,
  indiaMonthStart,
  indiaPreviousPeriod,
  overdueSectionIds,
  percentChange,
  performanceSeries,
  readingFlags,
  snapshotDate,
  strengthSeries,
  summarizeCampuses,
} from "./corporate-dashboard-metrics.js";

export {
  growthCount,
  indiaDate,
  indiaFeeMonthWindows,
  indiaMonthStart,
  indiaPreviousPeriod,
  snapshotDate,
} from "./corporate-dashboard-metrics.js";

/** Exams that have been released. Draft and cancelled stay off the card. */
export const RELEASED_EXAM_STATUSES = ["published", "in_progress", "completed", "locked"];

/** Rows saved before strength and performance history are measured again once. */
export const READING_VERSION = 3;

function rateNumber(value) {
  if (value == null) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  return Math.round(amount * 10) / 10;
}

function historyOf(value) {
  if (!Array.isArray(value)) return [];
  return value.map((row) => ({
    name: String(row?.name ?? ""),
    value: money(row?.value),
  }));
}

function countHistoryOf(value) {
  if (!Array.isArray(value)) return [];
  return value.map((row) => ({
    name: String(row?.name ?? ""),
    value: Math.max(0, Math.round(Number(row?.value) || 0)),
  }));
}

function rateHistoryOf(value) {
  if (!Array.isArray(value)) return [];
  return value.map((row) => ({
    name: String(row?.name ?? ""),
    value: row?.value == null || row?.value === "" ? null : rateNumber(row.value),
  }));
}

function cityOf(address) {
  if (!address || typeof address !== "object") return null;
  return address.city || address.town || null;
}

async function feeCollected(tenantId, from, until, inclusiveEnd) {
  const aggregate = await prisma.feePayment.aggregate({
    where: {
      tenantId,
      paymentDate: inclusiveEnd ? { gte: from, lte: until } : { gte: from, lt: until },
      status: { in: ["paid", "partial"] },
    },
    _sum: { amountPaid: true },
    _count: { _all: true },
  });
  return {
    collected: money(aggregate._sum?.amountPaid),
    paymentCount: aggregate._count?._all ?? 0,
  };
}

async function measureFeePosition(tenantId, academicYearId, now) {
  const [sectionFees, studentFees] = await Promise.all([
    prisma.sectionFee.findMany({
      where: { tenantId, academicYearId },
      select: { sectionId: true, terms: { select: { dueDate: true } } },
    }),
    prisma.studentFee.findMany({
      where: {
        tenantId,
        enrollment: {
          academicYearId,
          status: "active",
          student: { status: "active", deletedAt: null },
        },
      },
      select: {
        totalNegotiatedFee: true,
        enrollment: { select: { sectionId: true } },
        payments: {
          select: {
            status: true,
            amountPaid: true,
            refunds: { select: { amount: true } },
          },
        },
      },
    }),
  ]);
  return feePosition(
    studentFees.map((fee) => ({
      negotiated: fee.totalNegotiatedFee,
      sectionId: fee.enrollment.sectionId,
      payments: fee.payments,
    })),
    overdueSectionIds(sectionFees, now),
  );
}

async function measureExam(tenantId, examId) {
  const papers = await prisma.examSchedulePaper.findMany({
    where: { tenantId, schedule: { examId } },
    select: {
      passMarks: true,
      marks: { select: { marksObtained: true, isAbsent: true } },
    },
  });
  const marks = [];
  for (const paper of papers) {
    for (const mark of paper.marks) {
      marks.push({
        passMarks: paper.passMarks,
        marksObtained: mark.marksObtained,
        isAbsent: mark.isAbsent,
      });
    }
  }
  return examResult(papers.length, marks);
}

/** Released exams that can fall in the six-month window, with marks flattened. */
async function measureReleasedExams(tenantId, windows, now) {
  const exams = await prisma.exam.findMany({
    where: {
      tenantId,
      status: { in: RELEASED_EXAM_STATUSES },
      startDate: { lte: now },
      endDate: { gte: windows[0].start },
    },
    select: {
      startDate: true,
      endDate: true,
      schedules: {
        select: {
          papers: {
            select: {
              passMarks: true,
              marks: { select: { marksObtained: true, isAbsent: true } },
            },
          },
        },
      },
    },
  });
  return exams.map((exam) => {
    const marks = [];
    let paperCount = 0;
    for (const schedule of exam.schedules) {
      for (const paper of schedule.papers) {
        paperCount += 1;
        for (const mark of paper.marks) {
          marks.push({
            passMarks: paper.passMarks,
            marksObtained: mark.marksObtained,
            isAbsent: mark.isAbsent,
          });
        }
      }
    }
    return { startDate: exam.startDate, endDate: exam.endDate, paperCount, marks };
  });
}

async function measureCampus(tenantId, now) {
  const monthStart = indiaMonthStart(now);
  const previous = indiaPreviousPeriod(now);
  const months = indiaFeeMonthWindows(now);
  const [students, staff, fees, previousFees, accounts, exam, year, newStudents, leavePending, feeHistory, roll, releasedExams] =
    await Promise.all([
      prisma.student.count({
        where: { tenantId, status: "active", deletedAt: null },
      }),
      prisma.teacher.count({
        where: { tenantId, status: "active", deletedAt: null },
      }),
      feeCollected(tenantId, monthStart, now, true),
      feeCollected(tenantId, previous.previousStart, previous.previousEnd, false),
      prisma.accountTransaction.groupBy({
        by: ["type"],
        where: {
          tenantId,
          isVoided: false,
          transactionDate: { gte: monthStart, lte: now },
        },
        _sum: { amount: true },
      }),
      prisma.exam.findFirst({
        where: { tenantId, status: { in: RELEASED_EXAM_STATUSES } },
        orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
        select: { id: true, name: true, status: true, updatedAt: true },
      }),
      prisma.academicYear.findFirst({
        where: { tenantId, status: "active" },
        orderBy: { startDate: "desc" },
        select: { id: true },
      }),
      prisma.student.count({
        where: {
          tenantId,
          status: "active",
          deletedAt: null,
          createdAt: { gte: monthStart, lte: now },
        },
      }),
      prisma.leaveRequest.count({
        where: { tenantId, status: "pending" },
      }),
      Promise.all(
        months.map(async (month, index) => {
          const current = index === months.length - 1;
          const collected = await feeCollected(tenantId, month.start, current ? now : month.end, current);
          return { name: month.name, value: collected.collected };
        }),
      ),
      prisma.student.findMany({
        where: { tenantId },
        select: { status: true, createdAt: true, deletedAt: true },
      }),
      measureReleasedExams(tenantId, months, now),
    ]);

  let credit = 0;
  let debit = 0;
  for (const row of accounts) {
    const amount = money(row._sum?.amount);
    if (row.type === "credit") credit = amount;
    if (row.type === "debit") debit = amount;
  }

  const position = year
    ? await measureFeePosition(tenantId, year.id, now)
    : { demand: 0, outstanding: 0, overdueAmount: 0, overdueCount: 0, collectionRate: null };
  const examStats = exam
    ? await measureExam(tenantId, exam.id)
    : { paperCount: 0, marksEntered: 0, passCount: 0, passRate: null };

  return {
    studentCount: students,
    staffCount: staff,
    accountCredit: credit,
    accountDebit: debit,
    accountBalance: money(credit - debit),
    feesCollected: fees.collected,
    feePaymentCount: fees.paymentCount,
    feeDemand: position.demand,
    feeOutstanding: position.outstanding,
    feeOverdueAmount: position.overdueAmount,
    feeOverdueCount: position.overdueCount,
    collectionRate: position.collectionRate,
    feesPreviousPeriod: previousFees.collected,
    newStudentCount: newStudents,
    leavePending,
    examId: exam?.id ?? null,
    examName: exam?.name ?? null,
    examStatus: exam?.status ?? null,
    examUpdatedAt: exam?.updatedAt ?? null,
    examPaperCount: examStats.paperCount,
    examMarksEntered: examStats.marksEntered,
    examPassCount: examStats.passCount,
    examPassRate: examStats.passRate,
    feeHistory,
    strengthHistory: strengthSeries(roll, months, now),
    performanceHistory: performanceSeries(releasedExams, months, now),
  };
}

async function replaceReading(existing, metrics) {
  return prisma.corporateCampusSnapshot.update({
    where: { id: existing.id },
    data: {
      ...metrics,
      growthCount: existing.growthCount,
      readingVersion: READING_VERSION,
    },
  });
}

export async function ensureCampusSnapshot({ corporateId, tenantId, now = new Date() }) {
  const capturedOn = snapshotDate(now);
  const where = { corporate_snapshot_day: { corporateId, tenantId, capturedOn } };
  const existing = await prisma.corporateCampusSnapshot.findUnique({ where });
  if (existing && existing.readingVersion >= READING_VERSION) return existing;

  const metrics = await measureCampus(tenantId, now);
  if (existing) return replaceReading(existing, metrics);

  const previous = await prisma.corporateCampusSnapshot.findFirst({
    where: { corporateId, tenantId, capturedOn: { lt: capturedOn } },
    orderBy: { capturedOn: "desc" },
    select: { studentCount: true },
  });
  try {
    return await prisma.corporateCampusSnapshot.create({
      data: {
        corporateId,
        tenantId,
        capturedOn,
        ...metrics,
        growthCount: growthCount(metrics.studentCount, previous?.studentCount ?? null),
        readingVersion: READING_VERSION,
      },
    });
  } catch (error) {
    if (error?.code === "P2002") {
      const raced = await prisma.corporateCampusSnapshot.findUnique({ where });
      if (!raced) throw error;
      if (raced.readingVersion >= READING_VERSION) return raced;
      return replaceReading(raced, metrics);
    }
    throw error;
  }
}

async function readAttendanceToday(tenantId, staffCount, now) {
  const today = snapshotDate(now);
  const [sessions, staffRows] = await Promise.all([
    prisma.attendanceSession.findMany({
      where: { tenantId, date: today },
      select: { id: true },
    }),
    prisma.staffAttendance.findMany({
      where: { tenantId, date: today },
      select: { status: true },
    }),
  ]);
  let statusCounts = [];
  if (sessions.length) {
    const grouped = await prisma.attendanceMark.groupBy({
      by: ["status"],
      where: { tenantId, sessionId: { in: sessions.map((session) => session.id) } },
      _count: { _all: true },
    });
    statusCounts = grouped.map((row) => ({ status: row.status, count: row._count._all }));
  }
  return {
    students: countStudentAttendance(statusCounts, sessions.length),
    staff: countStaffAttendance(staffRows, staffCount),
  };
}

function presentCampus(campus, snapshot, attendanceToday) {
  const feesCollected = money(snapshot.feesCollected);
  const previousCollected = money(snapshot.feesPreviousPeriod);
  const presented = {
    tenantId: campus.tenantId,
    schoolName: campus.tenant.schoolName,
    domain: campus.tenant.domain ?? null,
    city: cityOf(campus.tenant.contactAddress),
    plan: campus.tenant.subscriptionPlan,
    capturedOn: indiaDate(snapshot.capturedOn),
    account: {
      credit: money(snapshot.accountCredit),
      debit: money(snapshot.accountDebit),
      balance: money(snapshot.accountBalance),
    },
    size: {
      students: snapshot.studentCount,
      staff: snapshot.staffCount,
    },
    growth: {
      students: snapshot.growthCount,
    },
    people: {
      newStudents: snapshot.newStudentCount,
      leavePending: snapshot.leavePending,
    },
    feesThisMonth: {
      collected: feesCollected,
      paymentCount: snapshot.feePaymentCount,
      previousCollected,
      changePercent: percentChange(feesCollected, previousCollected),
    },
    fees: {
      demand: money(snapshot.feeDemand),
      outstanding: money(snapshot.feeOutstanding),
      overdueAmount: money(snapshot.feeOverdueAmount),
      overdueCount: snapshot.feeOverdueCount,
      collectionRate: rateNumber(snapshot.collectionRate),
    },
    feeHistory: historyOf(snapshot.feeHistory),
    strengthHistory: countHistoryOf(snapshot.strengthHistory),
    performanceHistory: rateHistoryOf(snapshot.performanceHistory),
    attendanceToday,
    latestExam: snapshot.examId
      ? {
          id: snapshot.examId,
          name: snapshot.examName,
          status: snapshot.examStatus,
          updatedAt: snapshot.examUpdatedAt ? new Date(snapshot.examUpdatedAt).toISOString() : null,
          paperCount: snapshot.examPaperCount,
          marksEntered: snapshot.examMarksEntered,
          passCount: snapshot.examPassCount,
          passRate: rateNumber(snapshot.examPassRate),
        }
      : null,
  };
  presented.flags = readingFlags(presented);
  return presented;
}

export async function getMasterDashboard({ corporateAdminId, now = new Date() }) {
  if (!corporateAdminId) {
    throw new Error("This account is not a corporate admin.");
  }

  const admin = await prisma.corporateAdmin.findUnique({
    where: { id: corporateAdminId },
    select: {
      corporate: { select: { id: true, name: true, status: true } },
      user: { select: { status: true, deletedAt: true } },
    },
  });
  if (!admin || admin.user.deletedAt || admin.user.status !== "active") {
    throw new CorporateAccessError("This account is not active.");
  }
  if (admin.corporate.status !== "active") {
    throw new CorporateAccessError("This corporate is suspended.");
  }

  const campuses = await prisma.corporateCampus.findMany({
    where: { corporateId: admin.corporate.id },
    orderBy: { tenant: { schoolName: "asc" } },
    select: {
      tenantId: true,
      tenant: {
        select: {
          schoolName: true,
          domain: true,
          contactAddress: true,
          subscriptionPlan: true,
        },
      },
    },
  });

  const snapshots = await Promise.all(
    campuses.map((campus) =>
      ensureCampusSnapshot({
        corporateId: admin.corporate.id,
        tenantId: campus.tenantId,
        now,
      }),
    ),
  );
  const attendance = await Promise.all(
    snapshots.map((snapshot, index) => readAttendanceToday(campuses[index].tenantId, snapshot.staffCount, now)),
  );
  const presented = campuses.map((campus, index) => presentCampus(campus, snapshots[index], attendance[index]));

  return {
    corporateId: admin.corporate.id,
    corporateName: admin.corporate.name,
    capturedOn: indiaDate(now),
    group: summarizeCampuses(presented),
    attention: attentionItems(presented),
    campuses: presented,
  };
}


