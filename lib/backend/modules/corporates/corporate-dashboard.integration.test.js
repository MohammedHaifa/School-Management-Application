/**
 * Master dashboard snapshot against the local database.
 * Creates throwaway schools named "Proof School Dashboard ..." and deletes them.
 * Does not send SMS.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../lib/prisma.js";
import CorporateController from "./corporate.controller.js";
import CorporateService from "./corporate.service.js";
import { getMasterDashboard, snapshotDate } from "./corporate-dashboard.js";
import { indiaFeeMonthWindows } from "./corporate-dashboard-metrics.js";

const PROOF_SCHOOL = "Proof School Dashboard ";
const PROOF_CORPORATE = "Proof Corporate Dashboard ";
const DAY = new Date("2026-10-05T18:00:00+05:30");
const NEXT_DAY = new Date("2026-10-06T18:00:00+05:30");

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

async function sweep() {
  const tenants = await prisma.tenant.findMany({
    where: { schoolName: { startsWith: PROOF_SCHOOL }, domain: null },
    select: { id: true },
  });
  const corporates = await prisma.corporate.findMany({
    where: { name: { startsWith: PROOF_CORPORATE } },
    select: { id: true },
  });
  if (corporates.length) {
    await prisma.corporate.deleteMany({ where: { id: { in: corporates.map((row) => row.id) } } });
  }
  await prisma.user.deleteMany({
    where: { userType: "corporate", email: { startsWith: "proof-admin-dashboard-" } },
  });
  if (tenants.length) {
    await prisma.tenant.deleteMany({ where: { id: { in: tenants.map((row) => row.id) } } });
  }
}

async function stampExam(id, updatedAt) {
  await prisma.$executeRaw`UPDATE "exams" SET "updatedAt" = ${updatedAt} WHERE "id" = ${id}`;
}

test("master dashboard stores one snapshot per campus per India day", { timeout: 120_000 }, async () => {
  await sweep();
  const stamp = Date.now();
  const phone = `7${String(stamp).slice(-9)}`;
  const email = `proof-admin-dashboard-${stamp}@example.invalid`;

  try {
    const schoolA = await prisma.tenant.create({
      data: {
        schoolName: `${PROOF_SCHOOL}A ${stamp}`,
        contactAddress: { city: "Proof City" },
      },
      select: { id: true },
    });
    const schoolB = await prisma.tenant.create({
      data: { schoolName: `${PROOF_SCHOOL}B ${stamp}` },
      select: { id: true },
    });

    const year = await prisma.academicYear.create({
      data: {
        tenantId: schoolA.id,
        name: "2026-27",
        startDate: new Date("2026-06-01T00:00:00.000Z"),
        endDate: new Date("2027-03-31T00:00:00.000Z"),
        status: "active",
      },
    });
    const course = await prisma.course.create({
      data: { tenantId: schoolA.id, courseName: "Proof" },
    });
    const grade = await prisma.grade.create({
      data: { tenantId: schoolA.id, courseId: course.id, gradeName: "1" },
    });
    const section = await prisma.section.create({
      data: { tenantId: schoolA.id, gradeId: grade.id, sectionName: "A" },
    });
    const student = await prisma.student.create({
      data: {
        tenantId: schoolA.id,
        firstName: "Active",
        gender: "Female",
        gradeId: grade.id,
        sectionId: section.id,
        createdAt: new Date("2026-10-03T10:00:00+05:30"),
      },
    });
    await prisma.student.create({
      data: {
        tenantId: schoolA.id,
        firstName: "Inactive",
        gender: "Male",
        gradeId: grade.id,
        sectionId: section.id,
        status: "inactive",
      },
    });
    await prisma.student.create({
      data: {
        tenantId: schoolA.id,
        firstName: "Deleted",
        gender: "Male",
        gradeId: grade.id,
        sectionId: section.id,
        deletedAt: new Date("2026-09-01T00:00:00.000Z"),
      },
    });
    await prisma.teacher.create({
      data: { tenantId: schoolA.id, fullName: "Proof Teacher" },
    });
    await prisma.teacher.create({
      data: { tenantId: schoolA.id, fullName: "Former Teacher", status: "inactive" },
    });

    const enrollment = await prisma.studentEnrollment.create({
      data: {
        tenantId: schoolA.id,
        studentId: student.id,
        academicYearId: year.id,
        gradeId: grade.id,
        sectionId: section.id,
      },
    });
    const studentFee = await prisma.studentFee.create({
      data: {
        tenantId: schoolA.id,
        enrollmentId: enrollment.id,
        totalActualFee: 10000,
        totalNegotiatedFee: 10000,
      },
    });
    await prisma.feePayment.createMany({
      data: [
        {
          tenantId: schoolA.id,
          studentFeeId: studentFee.id,
          amountPaid: 1500,
          paymentDate: new Date("2026-10-05T10:00:00+05:30"),
          paymentMethod: "cash",
          status: "paid",
        },
        {
          tenantId: schoolA.id,
          studentFeeId: studentFee.id,
          amountPaid: 250,
          paymentDate: new Date("2026-10-02T10:00:00+05:30"),
          paymentMethod: "upi",
          status: "partial",
        },
        {
          tenantId: schoolA.id,
          studentFeeId: studentFee.id,
          amountPaid: 999,
          paymentDate: new Date("2026-10-05T11:00:00+05:30"),
          paymentMethod: "cash",
          status: "pending",
        },
        {
          tenantId: schoolA.id,
          studentFeeId: studentFee.id,
          amountPaid: 800,
          paymentDate: new Date("2026-09-15T10:00:00+05:30"),
          paymentMethod: "cash",
          status: "paid",
        },
        {
          tenantId: schoolA.id,
          studentFeeId: studentFee.id,
          amountPaid: 500,
          paymentDate: new Date("2026-09-04T10:00:00+05:30"),
          paymentMethod: "cash",
          status: "paid",
        },
      ],
    });
    const sectionFee = await prisma.sectionFee.create({
      data: { tenantId: schoolA.id, sectionId: section.id, academicYearId: year.id },
    });
    await prisma.feeTerm.create({
      data: {
        tenantId: schoolA.id,
        sectionFeeId: sectionFee.id,
        name: "Term 1",
        dueDate: new Date("2026-09-01T00:00:00.000Z"),
      },
    });

    const category = await prisma.accountCategory.create({
      data: { tenantId: schoolA.id, name: "General" },
    });
    await prisma.accountTransaction.createMany({
      data: [
        {
          tenantId: schoolA.id,
          categoryId: category.id,
          type: "credit",
          amount: 1000,
          transactionDate: new Date("2026-10-05T10:00:00+05:30"),
        },
        {
          tenantId: schoolA.id,
          categoryId: category.id,
          type: "debit",
          amount: 250,
          transactionDate: new Date("2026-10-03T10:00:00+05:30"),
        },
        {
          tenantId: schoolA.id,
          categoryId: category.id,
          type: "credit",
          amount: 500,
          isVoided: true,
          transactionDate: new Date("2026-10-05T12:00:00+05:30"),
        },
        {
          tenantId: schoolA.id,
          categoryId: category.id,
          type: "credit",
          amount: 100,
          transactionDate: new Date("2026-09-01T10:00:00+05:30"),
        },
      ],
    });

    const published = await prisma.exam.create({
      data: {
        tenantId: schoolA.id,
        academicYearId: year.id,
        name: "Term 1",
        examType: "quarterly",
        status: "published",
        startDate: new Date("2026-08-01T00:00:00.000Z"),
        endDate: new Date("2026-08-05T00:00:00.000Z"),
      },
    });
    const completed = await prisma.exam.create({
      data: {
        tenantId: schoolA.id,
        academicYearId: year.id,
        name: "Term 2",
        examType: "half_yearly",
        status: "completed",
        startDate: new Date("2026-09-01T00:00:00.000Z"),
        endDate: new Date("2026-09-05T00:00:00.000Z"),
      },
    });
    const draft = await prisma.exam.create({
      data: {
        tenantId: schoolA.id,
        academicYearId: year.id,
        name: "Term 3",
        examType: "annually",
        status: "draft",
        startDate: new Date("2026-10-01T00:00:00.000Z"),
        endDate: new Date("2026-10-05T00:00:00.000Z"),
      },
    });
    const cancelled = await prisma.exam.create({
      data: {
        tenantId: schoolA.id,
        academicYearId: year.id,
        name: "Cancelled paper",
        examType: "weekly",
        status: "cancelled",
        startDate: new Date("2026-10-01T00:00:00.000Z"),
        endDate: new Date("2026-10-02T00:00:00.000Z"),
      },
    });
    await stampExam(published.id, new Date("2026-08-01T00:00:00.000Z"));
    await stampExam(completed.id, new Date("2026-09-15T00:00:00.000Z"));
    await stampExam(draft.id, new Date("2026-10-01T00:00:00.000Z"));
    await stampExam(cancelled.id, new Date("2026-10-02T00:00:00.000Z"));

    const subject = await prisma.subject.create({
      data: { tenantId: schoolA.id, subjectName: "Maths", courseId: course.id },
    });
    const sectionSubject = await prisma.sectionSubject.create({
      data: { tenantId: schoolA.id, sectionId: section.id, subjectId: subject.id },
    });
    const schedule = await prisma.examSchedule.create({
      data: {
        tenantId: schoolA.id,
        examId: completed.id,
        sectionId: section.id,
        name: "Term 2 A",
        startDate: new Date("2026-09-01T00:00:00.000Z"),
        endDate: new Date("2026-09-05T00:00:00.000Z"),
      },
    });
    const paper = await prisma.examSchedulePaper.create({
      data: {
        tenantId: schoolA.id,
        scheduleId: schedule.id,
        sectionSubjectId: sectionSubject.id,
        examDate: new Date("2026-09-02T00:00:00.000Z"),
        startTime: 540,
        endTime: 720,
        maxMarks: 100,
        passMarks: 40,
      },
    });
    await prisma.examMark.create({
      data: {
        tenantId: schoolA.id,
        examPaperId: paper.id,
        enrollmentId: enrollment.id,
        marksObtained: 55,
      },
    });
    const leaveCategory = await prisma.leaveCategory.create({
      data: { tenantId: schoolA.id, name: "Sick", applicantType: "student" },
    });
    await prisma.leaveRequest.create({
      data: {
        tenantId: schoolA.id,
        applicantType: "student",
        studentId: student.id,
        enrollmentId: enrollment.id,
        leaveCategoryId: leaveCategory.id,
        startDate: new Date("2026-10-06T00:00:00.000Z"),
        endDate: new Date("2026-10-06T00:00:00.000Z"),
        reason: "Proof",
        status: "pending",
      },
    });

    const corporate = await CorporateService.create({ name: `${PROOF_CORPORATE}${stamp}` });
    await CorporateService.linkCampus(corporate.id, schoolA.id);
    await CorporateService.linkCampus(corporate.id, schoolB.id);
    const invited = await CorporateService.inviteAdmin(corporate.id, {
      fullName: "Proof Dashboard Admin",
      email,
      phone,
      inviteChannel: "none",
    });
    await CorporateService.registerAdmin({ token: invited.invite.token, password: "Secret123" });

    const denied = mockRes();
    await CorporateController.dashboard({ user: {} }, denied);
    assert.equal(denied.statusCode, 400);

    const data = await getMasterDashboard({ corporateAdminId: invited.admin.id, now: DAY });
    assert.equal(data.capturedOn, "2026-10-05");
    assert.equal(data.campuses.length, 2);

    const campusA = data.campuses.find((row) => row.tenantId === schoolA.id);
    const campusB = data.campuses.find((row) => row.tenantId === schoolB.id);
    assert.equal(campusA.schoolName, `${PROOF_SCHOOL}A ${stamp}`);
    assert.equal(campusA.city, "Proof City");
    assert.equal(campusA.plan, "free");
    assert.equal(campusA.size.students, 1);
    assert.equal(campusA.size.staff, 1);
    assert.equal(campusA.growth.students, null);
    assert.equal(campusA.feesThisMonth.collected, 1750);
    assert.equal(campusA.feesThisMonth.paymentCount, 2);
    assert.deepEqual(campusA.account, { credit: 1000, debit: 250, balance: 750 });
    assert.equal(campusA.latestExam.name, "Term 2");
    assert.equal(campusA.latestExam.status, "completed");
    assert.equal(campusA.latestExam.passRate, 100);
    assert.equal(campusA.latestExam.marksEntered, 1);
    assert.equal(campusA.latestExam.paperCount, 1);
    assert.equal(campusA.fees.demand, 10000);
    assert.equal(campusA.fees.outstanding, 6950);
    assert.equal(campusA.fees.overdueAmount, 6950);
    assert.equal(campusA.fees.overdueCount, 1);
    assert.equal(campusA.fees.collectionRate, 30.5);
    assert.equal(campusA.feesThisMonth.previousCollected, 500);
    assert.equal(campusA.feesThisMonth.changePercent, 250);
    assert.equal(campusA.people.newStudents, 1);
    assert.equal(campusA.people.leavePending, 1);
    assert.equal(campusA.attendanceToday.students.sessions, 0);
    assert.equal(campusA.flags.attendanceUnmarked, true);
    assert.equal(campusA.flags.collectionLow, true);
    const monthNames = indiaFeeMonthWindows(DAY).map((month) => month.name);
    assert.deepEqual(campusA.feeHistory.map((month) => month.name), monthNames);
    assert.equal(campusA.feeHistory[4].value, 1300);
    assert.equal(campusA.feeHistory[5].value, 1750);
    assert.deepEqual(campusA.strengthHistory.map((month) => month.name), monthNames);
    assert.deepEqual(campusA.strengthHistory.map((month) => month.value), [0, 0, 0, 0, 0, 1]);
    assert.equal(campusA.performanceHistory[4].value, 100);
    assert.ok(campusA.performanceHistory.every((month, index) => index === 4 || month.value == null));
    assert.deepEqual(campusB.strengthHistory.map((month) => month.value), [0, 0, 0, 0, 0, 0]);
    assert.ok(campusB.performanceHistory.every((month) => month.value == null));
    assert.equal(campusB.size.students, 0);
    assert.equal(campusB.feesThisMonth.collected, 0);
    assert.equal(campusB.fees.collectionRate, null);
    assert.equal(campusB.latestExam, null);
    assert.equal(campusB.growth.students, null);
    assert.equal(campusB.flags.attendanceUnmarked, false);
    assert.equal(data.group.feesCollected, 1750);
    assert.equal(data.group.outstanding, 6950);
    assert.equal(data.group.collectionRate, 30.5);
    assert.equal(data.group.feesChangePercent, 250);
    assert.equal(data.group.attendance.percentage, null);
    assert.equal(data.group.attendance.unmarkedSchools, 1);
    assert.deepEqual(
      data.attention.map((item) => item.title),
      ["Attendance not marked", "Collection 30.5%", data.attention[2].title],
    );
    assert.match(data.attention[2].title, /6,950/);
    assert.match(data.attention[2].title, /overdue/);

    const saved = await prisma.corporateCampusSnapshot.findUnique({
      where: {
        corporate_snapshot_day: {
          corporateId: corporate.id,
          tenantId: schoolA.id,
          capturedOn: snapshotDate(DAY),
        },
      },
    });
    assert.equal(saved.readingVersion, 3);
    await prisma.corporateCampusSnapshot.update({
      where: { id: saved.id },
      data: { readingVersion: 1, feeDemand: 0 },
    });
    const upgraded = await getMasterDashboard({ corporateAdminId: invited.admin.id, now: DAY });
    const upgradedA = upgraded.campuses.find((row) => row.tenantId === schoolA.id);
    assert.equal(upgradedA.fees.demand, 10000);
    assert.equal(upgradedA.size.students, 1);
    const upgradedRow = await prisma.corporateCampusSnapshot.findUnique({ where: { id: saved.id } });
    assert.equal(upgradedRow.readingVersion, 3);
    assert.equal(Number(upgradedRow.feeDemand), 10000);

    await prisma.student.create({
      data: {
        tenantId: schoolA.id,
        firstName: "Later",
        gender: "Female",
        gradeId: grade.id,
        sectionId: section.id,
        createdAt: new Date("2026-10-05T12:00:00+05:30"),
      },
    });
    const attendanceType = await prisma.attendanceType.create({
      data: { tenantId: schoolA.id, name: "Morning", category: "shift" },
    });
    const session = await prisma.attendanceSession.create({
      data: {
        tenantId: schoolA.id,
        academicYearId: year.id,
        sectionId: section.id,
        attendanceTypeId: attendanceType.id,
        date: snapshotDate(DAY),
      },
    });
    await prisma.attendanceMark.create({
      data: {
        tenantId: schoolA.id,
        sessionId: session.id,
        enrollmentId: enrollment.id,
        status: "present",
      },
    });
    const sameDay = await getMasterDashboard({ corporateAdminId: invited.admin.id, now: DAY });
    const sameA = sameDay.campuses.find((row) => row.tenantId === schoolA.id);
    assert.equal(sameA.size.students, 1);
    assert.equal(sameA.people.newStudents, 1);
    assert.equal(sameA.fees.demand, 10000);
    assert.equal(sameA.attendanceToday.students.percentage, 100);
    assert.equal(sameA.attendanceToday.students.present, 1);
    assert.equal(sameA.flags.attendanceUnmarked, false);
    assert.deepEqual(sameA.strengthHistory.map((month) => month.value), [0, 0, 0, 0, 0, 1]);
    assert.equal(sameDay.group.attendance.percentage, 100);
    assert.equal(sameDay.group.attendance.unmarkedSchools, 0);
    assert.equal(sameDay.attention.some((item) => item.title === "Attendance not marked"), false);
    const savedAgain = await prisma.corporateCampusSnapshot.findUnique({
      where: {
        corporate_snapshot_day: {
          corporateId: corporate.id,
          tenantId: schoolA.id,
          capturedOn: snapshotDate(DAY),
        },
      },
    });
    assert.equal(savedAgain.id, saved.id);

    const next = await getMasterDashboard({ corporateAdminId: invited.admin.id, now: NEXT_DAY });
    const nextA = next.campuses.find((row) => row.tenantId === schoolA.id);
    const nextB = next.campuses.find((row) => row.tenantId === schoolB.id);
    assert.equal(next.capturedOn, "2026-10-06");
    assert.equal(nextA.size.students, 2);
    assert.equal(nextA.growth.students, 1);
    assert.equal(nextA.strengthHistory[5].value, 2);
    assert.equal(nextA.performanceHistory[4].value, 100);
    assert.equal(nextA.people.newStudents, 2);
    assert.equal(nextA.feesThisMonth.collected, 1750);
    assert.equal(nextA.attendanceToday.students.sessions, 0);
    assert.equal(nextB.growth.students, 0);
    assert.equal(nextB.size.students, 0);

    const ok = mockRes();
    await CorporateController.dashboard({ user: { corporateAdminId: invited.admin.id } }, ok);
    assert.equal(ok.statusCode, 200);
    assert.equal(ok.body.status, "success");
    assert.equal(ok.body.data.corporateId, corporate.id);

    await prisma.corporate.update({ where: { id: corporate.id }, data: { status: "suspended" } });
    await assert.rejects(
      () => getMasterDashboard({ corporateAdminId: invited.admin.id, now: NEXT_DAY }),
      /This corporate is suspended/,
    );
  } finally {
    await sweep();
  }
});
