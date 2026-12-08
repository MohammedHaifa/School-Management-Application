import { prisma } from "../../lib/prisma.js";
import {
  applyLeavesToSession,
  coerceMarkWithLeave,
} from "../leave/leave-attendance.sync.js";
import { notifyIfStudentAbsent } from "./attendance-notifications.js";
import { sortRegisterStudents } from "./roll-number-order.js";

function mapSessionIn(data = {}, tenantId) {
  const out = { tenantId };

  if (data.academicYearId !== undefined) out.academicYearId = data.academicYearId;
  if (data.sectionId !== undefined) out.sectionId = data.sectionId;
  if (data.takenById !== undefined) out.takenById = data.takenById || null;
  if (data.attendanceTypeId !== undefined) out.attendanceTypeId = data.attendanceTypeId;
  if (data.date !== undefined) out.date = new Date(data.date);
  if (data.periodId !== undefined) out.periodId = data.periodId || null;
  if (data.sectionSubjectId !== undefined) out.sectionSubjectId = data.sectionSubjectId || null;
  if (data.examScheduleId !== undefined) out.examScheduleId = data.examScheduleId || null;
  if (data.shift !== undefined) out.shift = data.shift || null;
  if (data.notes !== undefined) out.notes = data.notes || null;

  return out;
}

function mapSessionOut(row) {
  if (!row) return null;

  return {
    id: row.id,
    tenantId: row.tenantId,
    academicYearId: row.academicYearId,
    sectionId: row.sectionId,
    takenById: row.takenById,
    attendanceTypeId: row.attendanceTypeId,
    date: row.date,
    periodId: row.periodId,
    sectionSubjectId: row.sectionSubjectId,
    examScheduleId: row.examScheduleId,
    shift: row.shift,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    academicYear: row.academicYear
      ? { id: row.academicYear.id, name: row.academicYear.name }
      : null,
    section: row.section
      ? { id: row.section.id, sectionName: row.section.sectionName }
      : null,
    attendanceType: row.attendanceType
      ? { id: row.attendanceType.id, name: row.attendanceType.name, category: row.attendanceType.category }
      : null,
    takenBy: row.takenBy
      ? { id: row.takenBy.id, fullName: row.takenBy.fullName }
      : null,
    period: row.period
      ? { id: row.period.id, name: row.period.name, startTime: row.period.startTime, endTime: row.period.endTime }
      : null,
    sectionSubject: row.sectionSubject
      ? {
          id: row.sectionSubject.id,
          subject: row.sectionSubject.subject
            ? { id: row.sectionSubject.subject.id, subjectName: row.sectionSubject.subject.subjectName }
            : null,
        }
      : null,
    examSchedule: row.examSchedule
      ? { id: row.examSchedule.id, name: row.examSchedule.name }
      : null,
    marks: row.marks
      ? row.marks.map((m) => ({
          id: m.id,
          enrollmentId: m.enrollmentId,
          status: m.status,
          remarks: m.remarks,
          student: m.enrollment
            ? {
                id: m.enrollment.student.id,
                firstName: m.enrollment.student.firstName,
                lastName: m.enrollment.student.lastName,
                rollNumber: m.enrollment.rollNumber,
              }
            : null,
        }))
      : null,
    _count: row._count
      ? {
          marks: row._count.marks,
          present: row._count.marks
            ? row.marks?.filter((m) => m.status === "present").length
            : 0,
        }
      : null,
  };
}

function mapMarkIn(data = {}, tenantId) {
  const out = { tenantId };

  if (data.sessionId !== undefined) out.sessionId = data.sessionId;
  if (data.enrollmentId !== undefined) out.enrollmentId = data.enrollmentId;
  if (data.status !== undefined) out.status = data.status;
  if (data.remarks !== undefined) out.remarks = data.remarks || null;

  return out;
}

class AttendanceService {
  // ---- Sessions ----

  async createSession(data, tenantId) {
    if (!data?.academicYearId) throw new Error("Academic year is required.");
    if (!data?.sectionId) throw new Error("Section is required.");
    if (!data?.attendanceTypeId) throw new Error("Attendance type is required.");
    if (!data?.date) throw new Error("Date is required.");

    const toCreate = mapSessionIn(data, tenantId);

    // Check for duplicate session
    const existing = await prisma.attendanceSession.findFirst({
      where: {
        tenantId,
        sectionId: toCreate.sectionId,
        date: toCreate.date,
        attendanceTypeId: toCreate.attendanceTypeId,
        periodId: toCreate.periodId || null,
      },
    });
    if (existing) {
      throw new Error("An attendance session already exists for this section, date, and attendance type/period.");
    }

    const created = await prisma.attendanceSession.create({
      data: toCreate,
      include: {
        academicYear: { select: { id: true, name: true } },
        section: { select: { id: true, sectionName: true } },
        attendanceType: { select: { id: true, name: true, category: true } },
        takenBy: { select: { id: true, fullName: true } },
        period: { select: { id: true, name: true, startTime: true, endTime: true } },
        sectionSubject: {
          select: {
            id: true,
            subject: { select: { id: true, subjectName: true } },
          },
        },
        examSchedule: { select: { id: true, name: true } },
        marks: {
          include: {
            enrollment: {
              select: {
                id: true,
                rollNumber: true,
                student: { select: { id: true, firstName: true, lastName: true } },
              },
            },
          },
        },
        _count: { select: { marks: true } },
      },
    });

    // Prefill leave marks for students with approved leave on this date
    try {
      await applyLeavesToSession(tenantId, created.id);
    } catch {
      // non-fatal
    }

    return this.getSessionById(created.id, tenantId);
  }

  async getSessionById(id, tenantId) {
    const row = await prisma.attendanceSession.findFirst({
      where: { id, tenantId },
      include: {
        academicYear: { select: { id: true, name: true } },
        section: { select: { id: true, sectionName: true } },
        attendanceType: { select: { id: true, name: true, category: true } },
        takenBy: { select: { id: true, fullName: true } },
        period: { select: { id: true, name: true, startTime: true, endTime: true } },
        sectionSubject: {
          select: {
            id: true,
            subject: { select: { id: true, subjectName: true } },
          },
        },
        examSchedule: { select: { id: true, name: true } },
        marks: {
          include: {
            enrollment: {
              select: {
                id: true,
                rollNumber: true,
                student: { select: { id: true, firstName: true, lastName: true } },
              },
            },
          },
        },
        _count: { select: { marks: true } },
      },
    });
    return mapSessionOut(row);
  }

  async getAllSessions(tenantId, filters = {}) {
    const where = { tenantId };

    if (filters.academicYearId) where.academicYearId = filters.academicYearId;
    if (filters.sectionId) where.sectionId = filters.sectionId;
    if (filters.attendanceTypeId) where.attendanceTypeId = filters.attendanceTypeId;
    if (filters.date) where.date = new Date(filters.date);
    if (filters.periodId) where.periodId = filters.periodId;
    if (filters.takenById) where.takenById = filters.takenById;

    if (filters.dateFrom || filters.dateTo) {
      where.date = {};
      if (filters.dateFrom) where.date.gte = new Date(filters.dateFrom);
      if (filters.dateTo) where.date.lte = new Date(filters.dateTo);
    }

    const rows = await prisma.attendanceSession.findMany({
      where,
      include: {
        academicYear: { select: { id: true, name: true } },
        section: { select: { id: true, sectionName: true } },
        attendanceType: { select: { id: true, name: true, category: true } },
        takenBy: { select: { id: true, fullName: true } },
        period: { select: { id: true, name: true, startTime: true, endTime: true } },
        sectionSubject: {
          select: {
            id: true,
            subject: { select: { id: true, subjectName: true } },
          },
        },
        examSchedule: { select: { id: true, name: true } },
        _count: { select: { marks: true } },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    });

    return rows.map(mapSessionOut);
  }

  async updateSession(id, data, tenantId) {
    const existing = await prisma.attendanceSession.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return null;

    const toUpdate = mapSessionIn(data, tenantId);
    delete toUpdate.tenantId;
    delete toUpdate.academicYearId;
    delete toUpdate.sectionId;
    delete toUpdate.attendanceTypeId;

    Object.keys(toUpdate).forEach((k) => toUpdate[k] === undefined && delete toUpdate[k]);

    if (Object.keys(toUpdate).length === 0) return this.getSessionById(id, tenantId);

    await prisma.attendanceSession.update({
      where: { id },
      data: toUpdate,
    });

    return this.getSessionById(id, tenantId);
  }

  async deleteSession(id, tenantId) {
    const existing = await prisma.attendanceSession.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return null;

    await prisma.attendanceMark.deleteMany({
      where: { sessionId: id, tenantId },
    });

    await prisma.attendanceSession.delete({
      where: { id },
    });

    return mapSessionOut(existing);
  }

  // ---- Combined create-session + mark in one call ----
  async markAttendance(data, tenantId) {
    if (!data?.academicYearId) throw new Error("Academic year is required.");
    if (!data?.sectionId) throw new Error("Section is required.");
    if (!data?.attendanceTypeId) throw new Error("Attendance type is required.");
    if (!data?.date) throw new Error("Date is required.");

    const toCreate = mapSessionIn(data, tenantId);

    // Check for existing session
    let session = await prisma.attendanceSession.findFirst({
      where: {
        tenantId,
        sectionId: toCreate.sectionId,
        date: toCreate.date,
        attendanceTypeId: toCreate.attendanceTypeId,
        periodId: toCreate.periodId || null,
      },
      include: {
        attendanceType: { select: { id: true, name: true, category: true } },
      },
    });

    // Create session if not exists
    if (!session) {
      session = await prisma.attendanceSession.create({
        data: toCreate,
        include: {
          attendanceType: { select: { id: true, name: true, category: true } },
        },
      });
    }

    // Upsert marks (leave-aware: approved leave → leave instead of absent)
    const marks = data.marks || [];
    const results = [];
    const errors = [];

    for (const mark of marks) {
      try {
        const result = await this.upsertMark(
          { sessionId: session.id, ...mark },
          tenantId
        );
        results.push(result);
      } catch (error) {
        errors.push({ mark, error: error.message });
      }
    }

    // Also apply approved leave for any enrollments not in the marks payload
    try {
      await applyLeavesToSession(tenantId, session.id);
    } catch {
      // non-fatal: leave sync should not block attendance save
    }

    // Absent parent alerts fire inside upsertMark (with leave suppress + cooldown)

    return { session: mapSessionOut(await this.getSessionById(session.id, tenantId)), results, errors };
  }

  // ---- Marks ----

  async getMarksForSession(sessionId, tenantId) {
    // Sync approved leave → marks so take-attendance UI shows leave by default
    try {
      await applyLeavesToSession(tenantId, sessionId);
    } catch {
      // non-fatal
    }

    const marks = await prisma.attendanceMark.findMany({
      where: { sessionId, tenantId },
      include: {
        enrollment: {
          select: {
            id: true,
            rollNumber: true,
            student: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
      orderBy: [{ enrollment: { rollNumber: "asc" } }],
    });

    return marks.map((m) => ({
      id: m.id,
      sessionId: m.sessionId,
      enrollmentId: m.enrollmentId,
      status: m.status,
      remarks: m.remarks,
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
      student: m.enrollment
        ? {
            id: m.enrollment.student.id,
            firstName: m.enrollment.student.firstName,
            lastName: m.enrollment.student.lastName,
            rollNumber: m.enrollment.rollNumber,
          }
        : null,
    }));
  }

  async upsertMark(data, tenantId) {
    if (!data?.sessionId) throw new Error("Session ID is required.");
    if (!data?.enrollmentId) throw new Error("Enrollment ID is required.");
    if (!data?.status) throw new Error("Attendance status is required.");

    const toUpsert = mapMarkIn(data, tenantId);

    // Load session so leave coverage (date / shift) can be evaluated
    const session = await prisma.attendanceSession.findFirst({
      where: { id: toUpsert.sessionId, tenantId },
      include: {
        attendanceType: { select: { id: true, name: true, category: true } },
      },
    });

    if (session) {
      const coerced = await coerceMarkWithLeave(
        tenantId,
        session,
        toUpsert.enrollmentId,
        toUpsert.status,
        toUpsert.remarks
      );
      toUpsert.status = coerced.status;
      if (coerced.remarks !== undefined) toUpsert.remarks = coerced.remarks;
    }

    const mark = await prisma.attendanceMark.upsert({
      where: {
        tenantId_sessionId_enrollmentId: {
          tenantId: toUpsert.tenantId,
          sessionId: toUpsert.sessionId,
          enrollmentId: toUpsert.enrollmentId,
        },
      },
      update: { status: toUpsert.status, remarks: toUpsert.remarks },
      create: toUpsert,
    });

    // Phase 1: parent alert when finally absent (not leave)
    try {
      await notifyIfStudentAbsent({
        tenantId,
        sessionId: mark.sessionId,
        enrollmentId: mark.enrollmentId,
        status: mark.status,
      });
    } catch {
      // non-fatal
    }

    return mark;
  }

  async bulkUpsertMarks(sessionId, marks, tenantId) {
    if (!sessionId) throw new Error("Session ID is required.");
    if (!Array.isArray(marks) || marks.length === 0) {
      throw new Error("Marks array is required.");
    }

    const results = [];
    const errors = [];

    for (const mark of marks) {
      try {
        // Skip notify per-mark during bulk; notify once after (avoids double send when
        // markAttendance also loops — upsert still notifies; for bulk-only paths OK)
        const result = await this.upsertMark(
          { sessionId, ...mark },
          tenantId
        );
        results.push(result);
      } catch (error) {
        errors.push({ mark, error: error.message });
      }
    }

    // Ensure students on approved leave are marked even if omitted from payload
    try {
      await applyLeavesToSession(tenantId, sessionId);
    } catch {
      // non-fatal
    }

    return { results, errors };
  }

  async deleteMark(id, tenantId) {
    const existing = await prisma.attendanceMark.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return null;

    await prisma.attendanceMark.delete({
      where: { id },
    });

    return existing;
  }

  // ---- Reports / Aggregations ----

  async getAttendanceSummary(tenantId, filters = {}) {
    const where = { tenantId };

    if (filters.academicYearId) where.academicYearId = filters.academicYearId;
    if (filters.sectionId) where.sectionId = filters.sectionId;
    if (filters.attendanceTypeId) where.attendanceTypeId = filters.attendanceTypeId;
    if (filters.date) where.date = new Date(filters.date);
    if (filters.dateFrom || filters.dateTo) {
      where.date = {};
      if (filters.dateFrom) where.date.gte = new Date(filters.dateFrom);
      if (filters.dateTo) where.date.lte = new Date(filters.dateTo);
    }

    const sessions = await prisma.attendanceSession.findMany({
      where,
      include: {
        _count: { select: { marks: true } },
        marks: {
          select: { status: true },
        },
      },
    });

    const summary = {
      totalSessions: sessions.length,
      totalMarks: 0,
      present: 0,
      absent: 0,
      late: 0,
      halfDay: 0,
      excused: 0,
      leave: 0,
    };

    for (const session of sessions) {
      summary.totalMarks += session._count.marks;
      for (const mark of session.marks) {
        switch (mark.status) {
          case "present": summary.present++; break;
          case "absent": summary.absent++; break;
          case "late": summary.late++; break;
          case "half_day": summary.halfDay++; break;
          case "excused": summary.excused++; break;
          case "leave": summary.leave++; break;
        }
      }
    }

    return summary;
  }

  async getStudentAttendance(tenantId, enrollmentId, filters = {}) {
    const where = { tenantId, enrollmentId };

    if (filters.academicYearId) {
      where.session = { academicYearId: filters.academicYearId };
    }
    if (filters.dateFrom || filters.dateTo) {
      where.session = where.session || {};
      where.session.date = {};
      if (filters.dateFrom) where.session.date.gte = new Date(filters.dateFrom);
      if (filters.dateTo) where.session.date.lte = new Date(filters.dateTo);
    }

    const marks = await prisma.attendanceMark.findMany({
      where,
      include: {
        session: {
          select: {
            id: true,
            date: true,
            attendanceType: { select: { id: true, name: true, category: true } },
            period: { select: { id: true, name: true } },
            sectionSubject: {
              select: {
                subject: { select: { id: true, subjectName: true } },
              },
            },
          },
        },
      },
      orderBy: [{ session: { date: "desc" } }],
    });

    return marks.map((m) => ({
      id: m.id,
      status: m.status,
      remarks: m.remarks,
      date: m.session.date,
      attendanceType: m.session.attendanceType,
      period: m.session.period,
      subject: m.session.sectionSubject?.subject || null,
    }));
  }

  // ---- Context Options (periods / exam schedules for a section) ----

  async getContextOptions(tenantId, sectionId, attendanceTypeId) {
    const type = await prisma.attendanceType.findFirst({
      where: { id: attendanceTypeId, tenantId },
    });

    if (!type) throw new Error("Attendance type not found.");

    const result = {
      attendanceType: { id: type.id, name: type.name, category: type.category },
      options: [],
    };

    if (type.category === "period") {
      // Get section's timetable structure and periods for today
      const section = await prisma.section.findFirst({
        where: { id: sectionId, tenantId },
        select: { structureId: true },
      });

      if (section?.structureId) {
        const today = new Date();
        const dayOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][today.getDay()];

        // Get periods from the structure, ordered by sort order
        const periods = await prisma.timetablePeriod.findMany({
          where: { tenantId, structureId: section.structureId },
          orderBy: { sortOrder: "asc" },
          select: { id: true, name: true, type: true, startTime: true, endTime: true, sortOrder: true },
        });

        // Filter periods that are class type (not break, lunch, etc.) — but still return all for reference
        result.options = periods.map((p) => ({
          id: p.id,
          name: p.name,
          type: p.type,
          startTime: p.startTime,
          endTime: p.endTime,
          sortOrder: p.sortOrder,
          label: `${p.name} (${Math.floor(p.startTime / 60).toString().padStart(2, "0")}:${(p.startTime % 60).toString().padStart(2, "0")} - ${Math.floor(p.endTime / 60).toString().padStart(2, "0")}:${(p.endTime % 60).toString().padStart(2, "0")})`,
        }));
      }
    } else if (type.category === "exam") {
      // Get today's exam schedules for the section
      const today = new Date();
      const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

      const schedules = await prisma.examSchedule.findMany({
        where: {
          tenantId,
          sectionId,
          startDate: { lte: endOfDay },
          endDate: { gte: startOfDay },
          status: { in: ["scheduled", "pending"] },
        },
        select: { id: true, name: true, startDate: true, endDate: true },
        orderBy: { startDate: "asc" },
      });

      result.options = schedules.map((s) => ({
        id: s.id,
        name: s.name,
        label: s.name,
      }));
    }

    return result;
  }

  // ---- Register View ----
  async getAttendanceRegister(tenantId, sectionId, month, year) {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);

    const activeYear = await prisma.academicYear.findFirst({
      where: { tenantId, status: "active" },
      select: { id: true },
    });

    const enrollments = await prisma.studentEnrollment.findMany({
      where: {
        tenantId,
        sectionId,
        status: "active",
        ...(activeYear?.id ? { academicYearId: activeYear.id } : {}),
      },
      include: {
        student: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { id: "asc" },
    });

    // Get all sessions for this section in the date range
    const sessions = await prisma.attendanceSession.findMany({
      where: {
        tenantId,
        sectionId,
        date: { gte: startDate, lte: endDate },
      },
      include: {
        attendanceType: { select: { id: true, name: true, category: true } },
        marks: { select: { enrollmentId: true, status: true } },
      },
      orderBy: { date: "asc" },
    });

    // Attendance UI is section + roll. Map marks to roll number; enrollmentId stays internal.
    const rollByEnrollmentId = new Map(
      enrollments
        .filter((e) => e.rollNumber != null && String(e.rollNumber).trim() !== "")
        .map((e) => [e.id, String(e.rollNumber).trim()]),
    );

    const dateMap = {};
    const activeTypes = new Set();

    for (const session of sessions) {
      const dateStr = session.date.toISOString().split("T")[0];
      if (!dateMap[dateStr]) dateMap[dateStr] = {};
      const typeName = session.attendanceType.name;
      activeTypes.add(typeName);

      const markMap = {};
      for (const mark of session.marks) {
        const roll = rollByEnrollmentId.get(mark.enrollmentId);
        if (!roll) continue;
        markMap[roll] = mark.status;
      }
      dateMap[dateStr][typeName] = markMap;
    }

    return {
      // rollNumber is text. Sort by the number in it so 2 comes before 10.
      enrollments: sortRegisterStudents(
        enrollments.map((e) => ({
          enrollmentId: e.id,
          rollNumber: e.rollNumber != null ? String(e.rollNumber).trim() : null,
          studentName: `${e.student.firstName} ${e.student.lastName}`.trim(),
        })),
      ),
      activeTypes: Array.from(activeTypes),
      attendance: dateMap,
    };
  }

  async resolveEnrollmentIdBySectionRoll(tenantId, sectionId, rollNumber) {
    const roll = rollNumber == null ? "" : String(rollNumber).trim();
    if (!sectionId || !roll) {
      throw new Error("sectionId and rollNumber are required.");
    }
    const activeYear = await prisma.academicYear.findFirst({
      where: { tenantId, status: "active" },
      select: { id: true },
    });
    const enrollment = await prisma.studentEnrollment.findFirst({
      where: {
        tenantId,
        sectionId,
        rollNumber: roll,
        status: "active",
        ...(activeYear?.id ? { academicYearId: activeYear.id } : {}),
      },
      select: { id: true },
      orderBy: { joinedAt: "desc" },
    });
    if (!enrollment) {
      throw new Error("No student found for this section roll number.");
    }
    return enrollment.id;
  }

  async getStudentAttendanceDetail(tenantId, enrollmentId, month, year) {
    if (!enrollmentId) {
      throw new Error("section roll number could not be mapped to an enrollment.");
    }
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);

    const enrollment = await prisma.studentEnrollment.findFirst({
      where: { id: enrollmentId, tenantId },
      include: {
        student: {
          select: { id: true, firstName: true, middleName: true, lastName: true, admissionNumber: true },
        },
        grade: { select: { id: true, gradeName: true } },
        section: { select: { id: true, sectionName: true } },
      },
    });

    const marks = await prisma.attendanceMark.findMany({
      where: {
        tenantId,
        enrollmentId,
        session: {
          date: { gte: startDate, lte: endDate },
        },
      },
      include: {
        session: {
          select: {
            id: true,
            date: true,
            attendanceType: { select: { id: true, name: true, category: true } },
          },
        },
      },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    });

    // Deduplicate: keep only the latest mark per (sessionId) combination
    // This handles pre-existing duplicates that may have accumulated before the upsert fix
    const seen = new Set();
    const deduped = [];
    for (const mark of marks) {
      if (!seen.has(mark.sessionId)) {
        seen.add(mark.sessionId);
        deduped.push(mark);
      }
    }

    const total = deduped.length;
    const present = deduped.filter((m) => m.status === "present").length;
    const absent = deduped.filter((m) => m.status === "absent").length;
    const late = deduped.filter((m) => m.status === "late").length;
    const halfDay = deduped.filter((m) => m.status === "half_day").length;
    const excused = deduped.filter((m) => m.status === "excused").length;
    const leave = deduped.filter((m) => m.status === "leave").length;
    // Attended-like for %: present + late (align with parent summary card)
    const attended = present + late;
    const percentage = total > 0 ? Math.round((attended / total) * 100) : 0;

    const toDateStr = (d) => {
      if (!d) return null;
      const dt = d instanceof Date ? d : new Date(d);
      if (Number.isNaN(dt.getTime())) return String(d).slice(0, 10);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      const day = String(dt.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    };

    const studentName = enrollment?.student
      ? [enrollment.student.firstName, enrollment.student.middleName, enrollment.student.lastName]
          .filter(Boolean)
          .join(" ")
      : null;

    return {
      enrollmentId,
      month,
      year,
      student: enrollment
        ? {
            id: enrollment.student?.id ?? null,
            fullName: studentName,
            admissionNumber: enrollment.student?.admissionNumber ?? null,
            rollNumber: enrollment.rollNumber ?? null,
            gradeName: enrollment.grade?.gradeName ?? null,
            sectionName: enrollment.section?.sectionName ?? null,
          }
        : null,
      stats: {
        total,
        present,
        absent,
        late,
        half_day: halfDay,
        excused,
        leave,
        percentage,
        uniqueDays: new Set(deduped.map((m) => toDateStr(m.session.date)).filter(Boolean)).size,
      },
      marks: deduped.map((m) => ({
        id: m.id,
        sessionId: m.sessionId,
        date: toDateStr(m.session.date),
        status: m.status,
        attendanceType: m.session.attendanceType?.name || null,
        attendanceTypeCategory: m.session.attendanceType?.category || null,
        remarks: m.remarks,
      })),
    };
  }
}

export default new AttendanceService();