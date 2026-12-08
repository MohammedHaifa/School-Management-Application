import { prisma } from "../../lib/prisma.js";
import FeeService from "./fee.service.js";
import { money, COUNTS_AS_PAID } from "./fee-totals.js";
import { buildPaymentMix, customRange, pctChange, rollupTermsByName } from "./fee-insight-range.js";

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

async function resolveAcademicYear(tenantId, filters = {}) {
  if (filters.academicYearId) {
    return prisma.academicYear.findFirst({
      where: { id: filters.academicYearId, tenantId },
      select: { id: true, name: true, startDate: true, endDate: true },
    });
  }
  return prisma.academicYear.findFirst({
    where: { tenantId, status: "active" },
    select: { id: true, name: true, startDate: true, endDate: true },
  });
}

async function resolveRange(tenantId, filters = {}) {
  const now = new Date();
  const preset = filters.preset || "month";
  let from;
  let to = endOfDay(now);
  let academicYear = null;
  let resolvedPreset = preset;
  const picked = filters.from && filters.to ? customRange(filters.from, filters.to) : null;

  if (picked) {
    from = picked.from;
    to = picked.to;
    resolvedPreset = "custom";
  } else if (preset === "today") {
    from = startOfDay(now);
  } else if (preset === "week") {
    from = startOfDay(now);
    from.setDate(from.getDate() - 6);
  } else if (preset === "year") {
    academicYear = await resolveAcademicYear(tenantId, filters);
    if (academicYear) {
      from = startOfDay(academicYear.startDate);
      to = endOfDay(academicYear.endDate);
    } else {
      from = startOfDay(new Date(now.getFullYear(), 0, 1));
    }
  } else {
    from = startOfDay(new Date(now.getFullYear(), now.getMonth(), 1));
  }

  const span = to.getTime() - from.getTime();
  const prevTo = new Date(from.getTime() - 1);
  const prevFrom = new Date(prevTo.getTime() - span);
  return {
    from,
    to,
    prevFrom,
    prevTo,
    preset: resolvedPreset,
    academicYear,
  };
}

function bucketKey(date, daily) {
  const d = new Date(date);
  if (daily) return d.toISOString().slice(0, 10);
  const jan1 = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d - jan1) / 86400000 + jan1.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, "0")}`;
}

function studentName(row) {
  const student = row.enrollment?.student;
  if (!student) return "Student";
  return `${student.firstName || ""} ${student.lastName || ""}`.trim() || "Student";
}

function enrollmentScope(filters) {
  const enrollment = {};
  if (filters.sectionId) enrollment.sectionId = filters.sectionId;
  if (filters.gradeId) enrollment.gradeId = filters.gradeId;
  if (filters.academicYearId) enrollment.academicYearId = filters.academicYearId;
  if (filters.courseId) enrollment.grade = { courseId: filters.courseId };
  return Object.keys(enrollment).length ? enrollment : null;
}

function paymentWhere(tenantId, range, filters) {
  const where = {
    tenantId,
    paymentDate: { gte: range.from, lte: range.to },
    status: { in: [...COUNTS_AS_PAID] },
  };
  const enrollment = enrollmentScope(filters);
  if (enrollment) where.studentFee = { enrollment };
  return where;
}

function refundWhere(tenantId, range, filters) {
  const where = {
    tenantId,
    refundDate: { gte: range.from, lte: range.to },
  };
  const enrollment = enrollmentScope(filters);
  if (enrollment) where.payment = { studentFee: { enrollment } };
  return where;
}

export async function getFeeInsights(tenantId, filters = {}) {
  const range = await resolveRange(tenantId, filters);
  const rosterFilters = { includeRoster: "1" };
  if (filters.academicYearId) rosterFilters.academicYearId = filters.academicYearId;
  else if (range.academicYear?.id) rosterFilters.academicYearId = range.academicYear.id;
  if (filters.sectionId) rosterFilters.sectionId = filters.sectionId;
  if (filters.gradeId) rosterFilters.gradeId = filters.gradeId;
  if (filters.courseId) rosterFilters.courseId = filters.courseId;
  const scopedFilters = {
    ...filters,
    academicYearId: rosterFilters.academicYearId || filters.academicYearId,
  };

  const [roster, payments, prevPayments, refunds, prevRefunds, sections, sectionFees] = await Promise.all([
    FeeService.getAllStudentFees(tenantId, rosterFilters),
    prisma.feePayment.findMany({
      where: paymentWhere(tenantId, range, scopedFilters),
      include: {
        studentFee: { include: { enrollment: { include: { student: true, section: true } } } },
        term: { select: { id: true, name: true, dueDate: true } },
        feeHead: { select: { id: true, name: true } },
      },
      orderBy: { paymentDate: "desc" },
    }),
    prisma.feePayment.findMany({
      where: paymentWhere(tenantId, { from: range.prevFrom, to: range.prevTo }, scopedFilters),
      select: { amountPaid: true, paymentMethod: true },
    }),
    prisma.feeRefund.findMany({
      where: refundWhere(tenantId, range, scopedFilters),
      select: { amount: true, payment: { select: { paymentMethod: true } } },
    }),
    prisma.feeRefund.findMany({
      where: refundWhere(tenantId, { from: range.prevFrom, to: range.prevTo }, scopedFilters),
      select: { amount: true, payment: { select: { paymentMethod: true } } },
    }),
    prisma.section.findMany({
      where: {
        tenantId,
        ...(filters.sectionId ? { id: filters.sectionId } : {}),
        ...(filters.gradeId ? { gradeId: filters.gradeId } : {}),
        ...(filters.courseId ? { grade: { courseId: filters.courseId } } : {}),
      },
      select: { id: true, sectionName: true, gradeId: true },
    }),
    prisma.sectionFee.findMany({
      where: {
        tenantId,
        ...(filters.sectionId ? { sectionId: filters.sectionId } : {}),
        ...(scopedFilters.academicYearId ? { academicYearId: scopedFilters.academicYearId } : {}),
      },
      select: { sectionId: true, academicYearId: true },
    }),
  ]);

  const expected = money(roster.reduce((sum, row) => sum + money(row.totalNegotiatedFee), 0));
  const outstanding = money(roster.reduce((sum, row) => sum + Math.max(0, money(row.balance)), 0));
  const concessions = money(roster.reduce((sum, row) => sum + money(row.discountAmount || 0), 0));
  const collectedLifetime = money(Math.max(0, expected - outstanding));
  const collectedPeriod = money(payments.reduce((sum, row) => sum + money(row.amountPaid), 0));
  const refundedPeriod = money(refunds.reduce((sum, row) => sum + money(row.amount), 0));
  const collected = money(Math.max(0, collectedPeriod - refundedPeriod));
  const prevCollected = money(
    prevPayments.reduce((sum, row) => sum + money(row.amountPaid), 0) -
      prevRefunds.reduce((sum, row) => sum + money(row.amount), 0),
  );
  const collectionRate = expected > 0 ? money((collectedLifetime / expected) * 100) : 0;

  const overdueRows = roster.filter((row) => row.collectionStatus === "overdue");
  const dueRows = roster.filter((row) => row.collectionStatus === "due");
  const paidRows = roster.filter((row) => row.collectionStatus === "paid");
  const defaultRows = roster.filter((row) => row.isSectionDefault);
  const overdueAmount = money(overdueRows.reduce((sum, row) => sum + Math.max(0, money(row.balance)), 0));

  const now = new Date();
  const inThirty = new Date(now.getTime() + 30 * 86400000);
  let nextTerm = null;
  for (const row of roster) {
    for (const term of row.terms || []) {
      if (!term.dueDate) continue;
      const due = new Date(term.dueDate);
      if (due < now || due > inThirty) continue;
      if (!nextTerm || due < new Date(nextTerm.dueDate)) {
        nextTerm = { name: term.name, dueDate: term.dueDate };
      }
    }
  }

  const sectionsWithFee = new Set(sectionFees.map((row) => row.sectionId));
  const sectionsMissingFee = sections.filter((section) => !sectionsWithFee.has(section.id)).length;

  const daily = range.to.getTime() - range.from.getTime() <= 45 * 86400000;
  const trendMap = new Map();
  for (const payment of payments) {
    const key = bucketKey(payment.paymentDate, daily);
    if (!trendMap.has(key)) trendMap.set(key, { label: key, expected: 0, collected: 0 });
    const bucket = trendMap.get(key);
    bucket.collected = money(bucket.collected + money(payment.amountPaid));
  }

  const paymentMix = buildPaymentMix({
    payments,
    refunds,
    previousPayments: prevPayments,
    previousRefunds: prevRefunds,
  });

  const termMap = new Map();
  for (const row of roster) {
    for (const term of row.terms || []) {
      if (!termMap.has(term.id)) {
        termMap.set(term.id, {
          id: term.id,
          name: term.name,
          dueDate: term.dueDate,
          sortOrder: term.sortOrder ?? 0,
          expected: 0,
          collected: 0,
        });
      }
      termMap.get(term.id).expected = money(termMap.get(term.id).expected + money(row.termShare || 0));
    }
  }
  const earliestTermId = [...termMap.values()].sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))[0]?.id;
  for (const payment of payments) {
    const termId = payment.termId && termMap.has(payment.termId) ? payment.termId : earliestTermId;
    if (!termId) continue;
    const row = termMap.get(termId);
    row.collected = money(row.collected + money(payment.amountPaid));
  }
  // Keep each section's due date for the chart. The card below collapses shared names.
  const termsBySection = [...termMap.values()];
  for (const term of termsBySection) {
    if (!term.dueDate) continue;
    const due = new Date(term.dueDate);
    if (due < range.from || due > range.to) continue;
    const key = bucketKey(due, daily);
    if (!trendMap.has(key)) trendMap.set(key, { label: key, expected: 0, collected: 0 });
    trendMap.get(key).expected = money(trendMap.get(key).expected + term.expected);
  }
  const terms = rollupTermsByName(termsBySection);
  const trend = [...trendMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, value]) => value);

  const headMap = new Map();
  for (const row of roster) {
    for (const head of row.heads || []) {
      const key = head.feeHeadId || head.feeHead?.name || "other";
      if (!headMap.has(key)) {
        headMap.set(key, { id: key, name: head.feeHead?.name || "Fee head", expected: 0 });
      }
      headMap.get(key).expected = money(headMap.get(key).expected + money(head.negotiatedAmount || head.actualAmount || 0));
    }
  }
  const feeHeads = [...headMap.values()].sort((a, b) => b.expected - a.expected).slice(0, 8);

  const sectionMap = new Map();
  for (const row of roster) {
    const key = row.enrollment?.section?.id || "none";
    if (!sectionMap.has(key)) {
      sectionMap.set(key, {
        id: key,
        name: row.enrollment?.section?.sectionName || "Unassigned",
        students: 0,
        outstanding: 0,
      });
    }
    const group = sectionMap.get(key);
    group.students += 1;
    group.outstanding = money(group.outstanding + Math.max(0, money(row.balance)));
  }
  const bySection = [...sectionMap.values()].sort((a, b) => b.outstanding - a.outstanding).slice(0, 8);

  const owing = roster
    .filter((row) => money(row.balance) > 0)
    .sort((a, b) => money(b.balance) - money(a.balance))
    .slice(0, 8)
    .map((row) => ({
      id: row.id,
      enrollmentId: row.enrollmentId,
      name: studentName(row),
      rollNumber: row.enrollment?.rollNumber || null,
      section: row.enrollment?.section?.sectionName || null,
      outstanding: money(row.balance),
      status: row.collectionStatus,
      isSectionDefault: Boolean(row.isSectionDefault),
    }));

  const recentPayments = payments.slice(0, 8).map((payment) => ({
    id: payment.id,
    date: payment.paymentDate,
    amount: money(payment.amountPaid),
    method: payment.paymentMethod || "other",
    term: payment.term?.name || null,
    party: payment.studentFee?.enrollment?.student
      ? `${payment.studentFee.enrollment.student.firstName || ""} ${payment.studentFee.enrollment.student.lastName || ""}`.trim()
      : "Student",
  }));

  return {
    range: {
      preset: range.preset,
      from: range.from.toISOString(),
      to: range.to.toISOString(),
      academicYear: range.academicYear
        ? { id: range.academicYear.id, name: range.academicYear.name }
        : null,
    },
    kpis: {
      expected,
      collected,
      collectedLifetime,
      outstanding,
      overdueAmount,
      concessions,
      collectionRate,
      refunded: refundedPeriod,
      change: {
        collected: pctChange(collected, prevCollected),
      },
    },
    openWork: {
      overdueCount: overdueRows.length,
      overdueAmount,
      dueCount: dueRows.length,
      paidCount: paidRows.length,
      defaultCount: defaultRows.length,
      studentCount: roster.length,
      nextTerm,
      sectionsMissingFee,
    },
    trend,
    paymentMix,
    terms,
    feeHeads,
    bySection,
    owing,
    recentPayments,
  };
}
