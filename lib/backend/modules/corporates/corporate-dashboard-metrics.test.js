import assert from "node:assert/strict";
import test from "node:test";
import {
  attentionItems,
  collectionRate,
  countStaffAttendance,
  countStudentAttendance,
  examResult,
  feePosition,
  indiaFeeMonthWindows,
  indiaPreviousPeriod,
  percentChange,
  performanceSeries,
  strengthSeries,
  summarizeCampuses,
} from "./corporate-dashboard-metrics.js";

const DAY = new Date("2026-10-05T18:00:00+05:30");

test("the previous India month uses the same elapsed stretch", () => {
  const october = indiaPreviousPeriod(DAY);
  assert.equal(october.previousStart.toISOString(), "2026-08-31T18:30:00.000Z");
  assert.equal(october.previousEnd.toISOString(), "2026-09-05T12:30:00.000Z");

  const march = indiaPreviousPeriod(new Date("2026-03-31T10:00:00+05:30"));
  assert.equal(march.previousStart.toISOString(), "2026-01-31T18:30:00.000Z");
  assert.equal(march.previousEnd.toISOString(), "2026-02-28T18:30:00.000Z");
});

test("fee history covers six India months ending this month", () => {
  const windows = indiaFeeMonthWindows(DAY);
  assert.equal(windows.length, 6);
  assert.equal(windows[0].start.toISOString(), "2026-04-30T18:30:00.000Z");
  assert.equal(windows[5].start.toISOString(), "2026-09-30T18:30:00.000Z");
  assert.equal(windows[5].end.toISOString(), "2026-10-31T18:30:00.000Z");
  assert.ok(windows.every((window) => window.name.length > 0));
  assert.notEqual(windows[0].name, windows[5].name);
});

test("collection rate stays empty until there is a demand", () => {
  assert.equal(collectionRate(0, 0), null);
  assert.equal(collectionRate(10000, 6950), 30.5);
  assert.equal(collectionRate(100, 0), 100);
  assert.equal(collectionRate(100, 100), 0);
  assert.equal(percentChange(1750, 500), 250);
  assert.equal(percentChange(100, 0), null);
  assert.equal(percentChange(100, 200), -50);
});

test("fee position counts refunds and only overdue sections", () => {
  const rows = [
    {
      negotiated: 1000,
      sectionId: "due",
      payments: [{ status: "paid", amountPaid: 400, refunds: [{ amount: 100 }] }],
    },
    {
      negotiated: 500,
      sectionId: "current",
      payments: [{ status: "pending", amountPaid: 500, refunds: [] }],
    },
  ];
  const position = feePosition(rows, ["due"]);
  assert.equal(position.demand, 1500);
  assert.equal(position.outstanding, 1200);
  assert.equal(position.overdueAmount, 700);
  assert.equal(position.overdueCount, 1);
  assert.equal(position.collectionRate, 20);

  const settled = feePosition(
    [{ negotiated: 100, sectionId: "due", payments: [{ status: "paid", amountPaid: 150, refunds: [] }] }],
    ["due"],
  );
  assert.equal(settled.outstanding, 0);
  assert.equal(settled.overdueCount, 0);
  assert.equal(settled.collectionRate, 100);
});

test("exam pass rate ignores absent marks and stays empty until marks exist", () => {
  assert.deepEqual(examResult(2, []), {
    paperCount: 2,
    marksEntered: 0,
    passCount: 0,
    passRate: null,
  });
  assert.equal(
    examResult(1, [
      { passMarks: 40, marksObtained: 55, isAbsent: false },
      { passMarks: 40, marksObtained: 10, isAbsent: false },
      { passMarks: 40, marksObtained: 90, isAbsent: true },
    ]).passRate,
    33.3,
  );
});

test("attendance counts match the school dashboard", () => {
  assert.equal(countStudentAttendance([], 0).percentage, null);
  const students = countStudentAttendance(
    [
      { status: "present", count: 7 },
      { status: "late", count: 1 },
      { status: "half_day", count: 1 },
      { status: "absent", count: 1 },
      { status: "excused", count: 1 },
    ],
    2,
  );
  assert.equal(students.present, 9);
  assert.equal(students.absent, 1);
  assert.equal(students.other, 1);
  assert.equal(students.percentage, 81.8);

  const staff = countStaffAttendance(
    [{ status: "checked_in" }, { status: "checked_out" }, { status: "on_leave" }],
    4,
  );
  assert.equal(staff.present, 2);
  assert.equal(staff.percentage, 66.7);
  assert.equal(countStaffAttendance([], 4).percentage, null);
});

function campus(overrides) {
  return {
    tenantId: "school",
    schoolName: "School",
    size: { students: 10, staff: 2 },
    growth: { students: 1 },
    people: { newStudents: 1, leavePending: 0 },
    feesThisMonth: { collected: 100, paymentCount: 1, previousCollected: 50, changePercent: 100 },
    fees: { demand: 1000, outstanding: 100, overdueAmount: 0, overdueCount: 0, collectionRate: 90 },
    feeHistory: [{ name: "Sep", value: 50 }, { name: "Oct", value: 100 }],
    account: { balance: 10 },
    attendanceToday: {
      students: { present: 9, absent: 1, other: 0, marked: 10, sessions: 1, percentage: 90 },
      staff: { present: 2, percentage: 100 },
    },
    ...overrides,
  };
}

test("attention keeps the five calls a chairman would make", () => {
  const quiet = attentionItems([campus()]);
  assert.deepEqual(quiet, []);

  const items = attentionItems([
    campus({
      tenantId: "a",
      schoolName: "Alpha",
      size: { students: 10, staff: 1 },
      attendanceToday: {
        students: { present: 0, absent: 0, other: 0, marked: 0, sessions: 0, percentage: null },
        staff: { percentage: null },
      },
      fees: { demand: 10000, outstanding: 6950, overdueAmount: 6950, overdueCount: 1, collectionRate: 30.5 },
      people: { newStudents: 0, leavePending: 1 },
    }),
    campus({
      tenantId: "b",
      schoolName: "Beta",
      attendanceToday: {
        students: { present: 2, absent: 8, other: 0, marked: 10, sessions: 1, percentage: 20 },
        staff: { percentage: 50 },
      },
      fees: { demand: 1000, outstanding: 800, overdueAmount: 800, overdueCount: 4, collectionRate: 20 },
      people: { newStudents: 0, leavePending: 6 },
    }),
    campus({
      tenantId: "c",
      schoolName: "Calm",
    }),
  ]);

  assert.equal(items.length, 5);
  assert.equal(items[0].title, "Attendance not marked");
  assert.equal(items[0].schoolName, "Alpha");
  assert.equal(items[1].title, "Attendance 20%");
  assert.equal(items[1].schoolName, "Beta");
  assert.equal(items[2].title, "Collection 20%");
  assert.equal(items[3].title, "Collection 30.5%");
  assert.match(items[4].title, /overdue/);
  assert.equal(items.filter((item) => item.id.startsWith("leave:")).length, 0);
});

test("group totals add the schools instead of averaging their rates", () => {
  const group = summarizeCampuses([
    campus({
      fees: { demand: 100, outstanding: 40, overdueAmount: 40, overdueCount: 1, collectionRate: 60 },
      feesThisMonth: { collected: 10, paymentCount: 1, previousCollected: 0, changePercent: null },
      feeHistory: [{ name: "Oct", value: 10 }],
      attendanceToday: {
        students: { present: 1, absent: 1, other: 0, marked: 2, sessions: 1, percentage: 50 },
        staff: {},
      },
    }),
    campus({
      tenantId: "other",
      size: { students: 0, staff: 0 },
      fees: { demand: 0, outstanding: 0, overdueAmount: 0, overdueCount: 0, collectionRate: null },
      feesThisMonth: { collected: 0, paymentCount: 0, previousCollected: 0, changePercent: null },
      feeHistory: [{ name: "Oct", value: 0 }],
      attendanceToday: {
        students: { present: 0, absent: 0, other: 0, marked: 0, sessions: 0, percentage: null },
        staff: {},
      },
    }),
  ]);
  assert.equal(group.collectionRate, 60);
  assert.equal(group.feesCollected, 10);
  assert.equal(group.feesChangePercent, null);
  assert.equal(group.attendance.percentage, 50);
  assert.equal(group.attendance.unmarkedSchools, 0);
  assert.deepEqual(group.feeHistory, [{ name: "Oct", value: 10 }]);
});

test("strength keeps the month-end roll and performance leaves a blank month", () => {
  const windows = indiaFeeMonthWindows(DAY);
  const strength = strengthSeries(
    [
      { status: "active", createdAt: "2026-05-01T00:00:00.000Z", deletedAt: null },
      { status: "active", createdAt: "2026-10-03T04:30:00.000Z", deletedAt: null },
      { status: "active", createdAt: "2026-05-01T00:00:00.000Z", deletedAt: "2026-09-01T00:00:00.000Z" },
      { status: "inactive", createdAt: "2026-01-01T00:00:00.000Z", deletedAt: null },
    ],
    windows,
    DAY,
  );
  // May through August still include the student deleted on 1 September. October adds the 3 October joiner.
  assert.deepEqual(
    strength.map((month) => month.value),
    [2, 2, 2, 2, 1, 2],
  );

  const performance = performanceSeries(
    [
      {
        startDate: "2026-09-01T00:00:00.000Z",
        endDate: "2026-09-05T00:00:00.000Z",
        paperCount: 1,
        marks: [
          { passMarks: 40, marksObtained: 55, isAbsent: false },
          { passMarks: 40, marksObtained: 10, isAbsent: false },
        ],
      },
      {
        startDate: "2026-09-10T00:00:00.000Z",
        endDate: "2026-09-12T00:00:00.000Z",
        paperCount: 1,
        marks: [{ passMarks: 40, marksObtained: null, isAbsent: true }],
      },
      {
        startDate: "2026-08-01T00:00:00.000Z",
        endDate: "2026-08-05T00:00:00.000Z",
        paperCount: 1,
        marks: [],
      },
      {
        startDate: "2026-10-01T00:00:00.000Z",
        endDate: "2026-10-20T00:00:00.000Z",
        paperCount: 1,
        marks: [{ passMarks: 40, marksObtained: 40, isAbsent: false }],
      },
      {
        startDate: "2026-11-01T00:00:00.000Z",
        endDate: "2026-11-05T00:00:00.000Z",
        paperCount: 1,
        marks: [{ passMarks: 40, marksObtained: 90, isAbsent: false }],
      },
    ],
    windows,
    DAY,
  );
  assert.equal(performance[3].value, null);
  assert.equal(performance[4].value, 33.3);
  assert.equal(performance[5].value, 100);
  assert.ok(performance.slice(0, 3).every((month) => month.value == null));
});
