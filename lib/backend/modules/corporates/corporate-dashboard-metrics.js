/**
 * Pure readings for the master dashboard.
 * Money and strength are saved once per India day. Attendance is not in here:
 * the page reads it when it opens, so a morning visit and an afternoon visit can differ.
 */
import { computeBalance, money } from "../fees/fee-totals.js";

const IST = "Asia/Kolkata";
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export const ATTENDANCE_ATTENTION_PERCENT = 85;
export const COLLECTION_ATTENTION_PERCENT = 75;
export const LEAVE_ATTENTION_COUNT = 5;
export const ATTENTION_LIMIT = 5;

export function indiaDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Midnight at the start of the India calendar month, as a UTC instant. */
export function indiaMonthStart(now = new Date()) {
  const [year, month] = indiaDate(now).split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1) - IST_OFFSET_MS);
}

/** UTC midnight of the India calendar day, for DATE columns. */
export function snapshotDate(now = new Date()) {
  return new Date(`${indiaDate(now)}T00:00:00.000Z`);
}

/**
 * Change in active students since the previous snapshot.
 * Null until a previous row exists. Zero means the count did not change.
 */
export function growthCount(studentCount, previousStudentCount) {
  if (previousStudentCount == null) return null;
  return studentCount - previousStudentCount;
}

/** Same elapsed stretch of the previous India month, clamped when that month is shorter. */
export function indiaPreviousPeriod(now = new Date()) {
  const currentStart = indiaMonthStart(now);
  const previousStart = indiaMonthStart(new Date(currentStart.getTime() - 1));
  const elapsed = now.getTime() - currentStart.getTime();
  const previousLength = currentStart.getTime() - previousStart.getTime();
  return {
    currentStart,
    previousStart,
    previousEnd: new Date(previousStart.getTime() + Math.min(elapsed, previousLength)),
  };
}

/** Six India months ending with the month of `now`, oldest first. */
export function indiaFeeMonthWindows(now = new Date()) {
  const [year, month] = indiaDate(now).split("-").map(Number);
  const format = new Intl.DateTimeFormat("en-IN", { timeZone: IST, month: "short" });
  const windows = [];
  for (let index = 0; index < 6; index += 1) {
    const monthIndex = month - 1 - 5 + index;
    const start = new Date(Date.UTC(year, monthIndex, 1) - IST_OFFSET_MS);
    const end = new Date(Date.UTC(year, monthIndex + 1, 1) - IST_OFFSET_MS);
    windows.push({ name: format.format(start), start, end });
  }
  return windows;
}

export function attendancePercent(present, marked) {
  if (!marked || marked <= 0) return null;
  return Math.round((present / marked) * 1000) / 10;
}

/** Null when the earlier period collected nothing, so a percentage would have no base. */
export function percentChange(current, previous) {
  const nowAmount = money(current);
  const thenAmount = money(previous);
  if (!(thenAmount > 0)) return null;
  return Math.round(((nowAmount - thenAmount) / thenAmount) * 1000) / 10;
}

/** Null when this year's negotiated demand is zero. */
export function collectionRate(demand, outstanding) {
  const demanded = money(demand);
  if (!(demanded > 0)) return null;
  const stillDue = Math.max(0, money(outstanding));
  const collected = Math.max(0, demanded - stillDue);
  return Math.round((collected / demanded) * 1000) / 10;
}

export function overdueSectionIds(sectionFees, now) {
  const ids = [];
  for (const fee of sectionFees || []) {
    const passed = (fee.terms || []).some((term) => term.dueDate && new Date(term.dueDate) < now);
    if (passed) ids.push(fee.sectionId);
  }
  return ids;
}

/**
 * Demand and outstanding follow the fee screen: negotiated fee, paid and partial
 * payments, refunds added back, and a balance below zero counted as nothing owed.
 * Overdue is a positive balance in a section whose term date has already passed.
 */
export function feePosition(rows, overdueSections) {
  const overdue = overdueSections instanceof Set ? overdueSections : new Set(overdueSections || []);
  let demand = 0;
  let outstanding = 0;
  let overdueAmount = 0;
  let overdueCount = 0;
  for (const row of rows || []) {
    const negotiated = money(row.negotiated);
    const balance = computeBalance(negotiated, row.payments || []);
    const due = Math.max(0, balance);
    demand = money(demand + negotiated);
    outstanding = money(outstanding + due);
    if (due > 0 && overdue.has(row.sectionId)) {
      overdueAmount = money(overdueAmount + due);
      overdueCount += 1;
    }
  }
  return {
    demand,
    outstanding,
    overdueAmount,
    overdueCount,
    collectionRate: collectionRate(demand, outstanding),
  };
}

/** Pass rate counts entered marks. An absent mark is entered and not a pass. Null until any mark exists. */
export function examResult(paperCount, marks) {
  const entered = marks || [];
  const passCount = entered.filter((mark) => {
    if (mark.isAbsent || mark.marksObtained == null) return false;
    return Number(mark.marksObtained) >= Number(mark.passMarks);
  }).length;
  const marksEntered = entered.length;
  return {
    paperCount: paperCount || 0,
    marksEntered,
    passCount,
    passRate: marksEntered > 0 ? Math.round((passCount / marksEntered) * 1000) / 10 : null,
  };
}

export function countStudentAttendance(statusCounts, sessions) {
  if (!sessions) {
    return { present: 0, absent: 0, other: 0, marked: 0, sessions: 0, percentage: null };
  }
  let present = 0;
  let absent = 0;
  let other = 0;
  for (const row of statusCounts || []) {
    const count = row.count || 0;
    if (row.status === "present" || row.status === "late" || row.status === "half_day") present += count;
    else if (row.status === "absent") absent += count;
    else other += count;
  }
  const marked = present + absent + other;
  return {
    present,
    absent,
    other,
    marked,
    sessions,
    percentage: attendancePercent(present, marked),
  };
}

/** Same staff-present rule as the school dashboard. */
export function countStaffAttendance(rows, activeStaff) {
  let present = 0;
  let absent = 0;
  let onLeave = 0;
  let pending = 0;
  for (const row of rows || []) {
    if (row.status === "checked_in" || row.status === "checked_out") present += 1;
    else if (row.status === "absent") absent += 1;
    else if (row.status === "on_leave") onLeave += 1;
    else pending += 1;
  }
  const recorded = (rows || []).length;
  const denominator = activeStaff > 0 ? Math.max(activeStaff - onLeave, 0) : present + absent + pending;
  return {
    present,
    absent,
    onLeave,
    pending,
    recorded,
    // No staff row yet means the day was not marked. Zero present against the headcount would read as everyone absent.
    percentage: recorded > 0 ? attendancePercent(present, denominator) : null,
  };
}

function timeOf(value) {
  if (value == null || value === "") return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : null;
}

/**
 * Active students for the same six India months as fee collection.
 * The open month is today's roll: active and not deleted.
 * An earlier month counts a student who had joined before the next month
 * and was not deleted before that month ended.
 * Someone marked inactive is left out of every month. The roll only stores the current status.
 */
export function strengthSeries(students, windows, now) {
  const instant = now.getTime();
  return (windows || []).map((window, index) => {
    const current = index === windows.length - 1;
    const until = current ? instant : new Date(window.end).getTime();
    let value = 0;
    for (const student of students || []) {
      if (student?.status !== "active") continue;
      const created = timeOf(student.createdAt);
      if (created == null) continue;
      const deleted = timeOf(student.deletedAt);
      if (current) {
        if (deleted == null && created <= until) value += 1;
        continue;
      }
      if (created >= until) continue;
      if (deleted != null && deleted < until) continue;
      value += 1;
    }
    return { name: window.name, value };
  });
}

/**
 * Pass rate of released exams across those months.
 * An exam that has ended is counted in the month of its end date.
 * An exam that is still running is counted in the open month.
 * Null when that month has no entered marks. Zero means every entered mark failed.
 * The caller leaves out draft and cancelled exams.
 */
export function performanceSeries(exams, windows, now) {
  const instant = now.getTime();
  return (windows || []).map((window, index) => {
    const current = index === windows.length - 1;
    const from = new Date(window.start).getTime();
    const until = current ? instant : new Date(window.end).getTime();
    const marks = [];
    let paperCount = 0;
    for (const exam of exams || []) {
      const ended = timeOf(exam.endDate);
      if (ended == null) continue;
      const started = timeOf(exam.startDate) ?? ended;
      let when = ended;
      if (ended > instant) {
        if (!current || started > instant) continue;
        when = instant;
      }
      const inside = current ? when >= from && when <= until : when >= from && when < until;
      if (!inside) continue;
      paperCount += exam.paperCount || 0;
      for (const mark of exam.marks || []) marks.push(mark);
    }
    return { name: window.name, value: examResult(paperCount, marks).passRate };
  });
}

export function sumFeeHistory(histories) {
  const rows = histories || [];
  const length = rows.reduce((max, history) => Math.max(max, history?.length || 0), 0);
  return Array.from({ length }, (_, index) => ({
    name: rows.map((history) => history?.[index]?.name).find(Boolean) || "",
    value: money(rows.reduce((sum, history) => sum + money(history?.[index]?.value), 0)),
  }));
}

export function attendanceNotMarked(campus) {
  const students = campus?.size?.students ?? 0;
  const attendance = campus?.attendanceToday?.students;
  if (!attendance) return false;
  return students > 0 && (attendance.sessions === 0 || attendance.marked === 0);
}

export function readingFlags(campus) {
  const fees = campus?.fees || {};
  const attendance = campus?.attendanceToday?.students;
  const leavePending = campus?.people?.leavePending ?? 0;
  return {
    attendanceUnmarked: attendanceNotMarked(campus),
    attendanceLow: Boolean(
      attendance &&
        attendance.marked > 0 &&
        attendance.percentage != null &&
        attendance.percentage < ATTENDANCE_ATTENTION_PERCENT,
    ),
    collectionLow: Boolean(
      fees.collectionRate != null && fees.demand > 0 && fees.collectionRate < COLLECTION_ATTENTION_PERCENT,
    ),
    leaveWaiting: leavePending >= LEAVE_ATTENTION_COUNT,
  };
}

function formatRate(value) {
  const rounded = Math.round(Number(value) * 10) / 10;
  return `${rounded}%`;
}

function formatInr(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(money(amount)));
}

/**
 * At most five calls a chairman would make.
 * Unmarked attendance comes first, then a weak attendance rate, weak collection,
 * overdue fees, and a leave queue.
 */
export function attentionItems(campuses) {
  const items = [];
  for (const campus of campuses || []) {
    const attendance = campus.attendanceToday?.students;
    const fees = campus.fees || {};
    const leavePending = campus.people?.leavePending ?? 0;
    if (attendanceNotMarked(campus)) {
      items.push({
        id: `unmarked:${campus.tenantId}`,
        tenantId: campus.tenantId,
        schoolName: campus.schoolName,
        rank: 0,
        sort: 0,
        title: "Attendance not marked",
        detail: campus.schoolName,
      });
    } else if (
      attendance?.percentage != null &&
      attendance.marked > 0 &&
      attendance.percentage < ATTENDANCE_ATTENTION_PERCENT
    ) {
      items.push({
        id: `attendance:${campus.tenantId}`,
        tenantId: campus.tenantId,
        schoolName: campus.schoolName,
        rank: 1,
        sort: attendance.percentage,
        title: `Attendance ${formatRate(attendance.percentage)}`,
        detail: `${campus.schoolName} · ${attendance.present} present of ${attendance.marked}`,
      });
    }
    if (fees.collectionRate != null && fees.demand > 0 && fees.collectionRate < COLLECTION_ATTENTION_PERCENT) {
      items.push({
        id: `collection:${campus.tenantId}`,
        tenantId: campus.tenantId,
        schoolName: campus.schoolName,
        rank: 2,
        sort: fees.collectionRate,
        title: `Collection ${formatRate(fees.collectionRate)}`,
        detail: `${campus.schoolName} · ${formatInr(fees.outstanding)} still to collect`,
      });
    }
    if ((fees.overdueCount || 0) > 0) {
      items.push({
        id: `overdue:${campus.tenantId}`,
        tenantId: campus.tenantId,
        schoolName: campus.schoolName,
        rank: 3,
        sort: -money(fees.overdueAmount),
        title: `${formatInr(fees.overdueAmount)} overdue`,
        detail: `${campus.schoolName} · ${fees.overdueCount} ${fees.overdueCount === 1 ? "student" : "students"}`,
      });
    }
    if (leavePending >= LEAVE_ATTENTION_COUNT) {
      items.push({
        id: `leave:${campus.tenantId}`,
        tenantId: campus.tenantId,
        schoolName: campus.schoolName,
        rank: 4,
        sort: -leavePending,
        title: `${leavePending} leave requests waiting`,
        detail: campus.schoolName,
      });
    }
  }
  return items
    .sort((a, b) => a.rank - b.rank || a.sort - b.sort || String(a.schoolName).localeCompare(String(b.schoolName)))
    .slice(0, ATTENTION_LIMIT)
    .map(({ id, tenantId, schoolName, title, detail }) => ({ id, tenantId, schoolName, title, detail }));
}

export function summarizeCampuses(campuses) {
  const rows = campuses || [];
  const sum = (pick) => rows.reduce((total, campus) => total + pick(campus), 0);
  const demand = money(sum((campus) => campus.fees?.demand || 0));
  const outstanding = money(sum((campus) => campus.fees?.outstanding || 0));
  const collected = money(sum((campus) => campus.feesThisMonth?.collected || 0));
  const previous = money(sum((campus) => campus.feesThisMonth?.previousCollected || 0));
  const present = sum((campus) => campus.attendanceToday?.students?.present || 0);
  const marked = sum((campus) => campus.attendanceToday?.students?.marked || 0);
  const growthValues = rows.map((campus) => campus.growth?.students).filter((value) => value != null);
  return {
    schools: rows.length,
    students: sum((campus) => campus.size?.students || 0),
    staff: sum((campus) => campus.size?.staff || 0),
    growth: growthValues.length ? growthValues.reduce((total, value) => total + value, 0) : null,
    newStudents: sum((campus) => campus.people?.newStudents || 0),
    leavePending: sum((campus) => campus.people?.leavePending || 0),
    feesCollected: collected,
    feesPrevious: previous,
    feesChangePercent: percentChange(collected, previous),
    paymentCount: sum((campus) => campus.feesThisMonth?.paymentCount || 0),
    demand,
    outstanding,
    overdueAmount: money(sum((campus) => campus.fees?.overdueAmount || 0)),
    overdueCount: sum((campus) => campus.fees?.overdueCount || 0),
    collectionRate: collectionRate(demand, outstanding),
    accountBalance: money(sum((campus) => campus.account?.balance || 0)),
    attendance: {
      present,
      marked,
      percentage: attendancePercent(present, marked),
      unmarkedSchools: rows.filter((campus) => attendanceNotMarked(campus)).length,
    },
    feeHistory: sumFeeHistory(rows.map((campus) => campus.feeHistory || [])),
  };
}
