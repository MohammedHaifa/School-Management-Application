import { prisma } from "../../lib/prisma.js";
import { ensureEmployeeForUser } from "../teachers/ensure-employee-for-user.js";
import { parseGpsFix, evaluateCampusPresence, requireOnCampus } from "./campus-geofence.js";

function mapSessionOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    checkInTime: row.checkInTime,
    checkInLat: row.checkInLat,
    checkInLng: row.checkInLng,
    checkInAccuracy: row.checkInAccuracy,
    checkInMethod: row.checkInMethod,
    checkInOnCampus: row.checkInOnCampus ?? null,
    checkInDistanceMeters: row.checkInDistanceMeters ?? null,
    checkOutTime: row.checkOutTime,
    checkOutLat: row.checkOutLat,
    checkOutLng: row.checkOutLng,
    checkOutAccuracy: row.checkOutAccuracy,
    checkOutMethod: row.checkOutMethod,
    checkOutOnCampus: row.checkOutOnCampus ?? null,
    checkOutDistanceMeters: row.checkOutDistanceMeters ?? null,
    durationMinutes: row.durationMinutes,
    createdAt: row.createdAt,
  };
}

async function loadCampusPin(tenantId) {
  return prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { campusLat: true, campusLng: true, campusRadiusMeters: true },
  });
}

function campusMeta(campus) {
  const configured = campus?.campusLat != null && campus?.campusLng != null;
  return {
    configured,
    radiusMeters: campus?.campusRadiusMeters ?? 200,
  };
}

function mapRecordOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    teacherId: row.teacherId,
    date: row.date,
    checkInTime: row.checkInTime,
    checkOutTime: row.checkOutTime,
    status: row.status,
    totalMinutes: row.totalMinutes,
    sessionCount: row.sessionCount,
    remarks: row.remarks,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    teacher: row.teacher
      ? {
          id: row.teacher.id,
          fullName: row.teacher.fullName,
          employeeCode: row.teacher.employeeCode,
          employeeType: row.teacher.employeeType,
          phone: row.teacher.phone,
        }
      : null,
    sessions: row.sessions ? row.sessions.map(mapSessionOut) : [],
  };
}

class StaffAttendanceService {
  // ---- Check-in / Check-out (self-service) ----

  async checkIn(tenantId, userId, data = {}) {
    const teacher = await ensureEmployeeForUser(tenantId, userId);
    if (!teacher) {
      throw new Error("No employee profile could be created for your account. Contact admin.");
    }

    const gps = parseGpsFix(data, "check in");
    if (!gps.ok) throw new Error(gps.error);
    const campus = await loadCampusPin(tenantId);
    const presence = requireOnCampus(gps, campus, "check in");

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Find or create daily parent record
    let parent = await prisma.staffAttendance.findFirst({
      where: { tenantId, teacherId: teacher.id, date: today },
    });

    if (!parent) {
      parent = await prisma.staffAttendance.create({
        data: {
          tenantId,
          teacherId: teacher.id,
          date: today,
          status: "checked_in",
          sessionCount: 1,
        },
      });
    } else {
      // Close any still-open sessions before creating new one
      await prisma.staffAttendanceSession.updateMany({
        where: { tenantId, attendanceId: parent.id, checkOutTime: null },
        data: { checkOutTime: new Date(), durationMinutes: 0 },
      });
      await prisma.staffAttendance.update({
        where: { id: parent.id },
        data: { status: "checked_in", sessionCount: { increment: 1 } },
      });
    }

    // Create new session
    const session = await prisma.staffAttendanceSession.create({
      data: {
        tenantId,
        attendanceId: parent.id,
        checkInTime: new Date(),
        checkInLat: gps.lat,
        checkInLng: gps.lng,
        checkInAccuracy: gps.accuracy,
        checkInMethod: data.checkInMethod || "gps",
        checkInOnCampus: presence.onCampus,
        checkInDistanceMeters: presence.distanceMeters,
      },
    });

    // Update parent convenience fields
    await prisma.staffAttendance.update({
      where: { id: parent.id },
      data: { checkInTime: session.checkInTime },
    });

    return this._getFullRecord(parent.id, tenantId);
  }

  async checkOut(tenantId, userId, data = {}) {
    const teacher = await ensureEmployeeForUser(tenantId, userId);
    if (!teacher) {
      throw new Error("No employee profile could be created for your account. Contact admin.");
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const parent = await prisma.staffAttendance.findFirst({
      where: { tenantId, teacherId: teacher.id, date: today },
    });

    if (!parent) {
      throw new Error("No check-in record found for today. Please check in first.");
    }

    // Find latest unfinished session
    const openSession = await prisma.staffAttendanceSession.findFirst({
      where: { tenantId, attendanceId: parent.id, checkOutTime: null },
      orderBy: { checkInTime: "desc" },
    });

    if (!openSession) {
      throw new Error("You are not currently checked in. All sessions are already closed.");
    }

    const gps = parseGpsFix(data, "check out");
    if (!gps.ok) throw new Error(gps.error);
    const campus = await loadCampusPin(tenantId);
    const presence = evaluateCampusPresence(gps, campus);

    const now = new Date();
    const durationMs = now.getTime() - openSession.checkInTime.getTime();
    const durationMinutes = Math.round(durationMs / 60000);

    await prisma.staffAttendanceSession.update({
      where: { id: openSession.id },
      data: {
        checkOutTime: now,
        checkOutLat: gps.lat,
        checkOutLng: gps.lng,
        checkOutAccuracy: gps.accuracy,
        checkOutMethod: data.checkOutMethod || "gps",
        checkOutOnCampus: presence.onCampus,
        checkOutDistanceMeters: presence.distanceMeters,
        durationMinutes,
      },
    });

    // Recalculate parent totals
    const allSessions = await prisma.staffAttendanceSession.findMany({
      where: { tenantId, attendanceId: parent.id },
      select: { durationMinutes: true, checkOutTime: true },
    });

    const totalMinutes = allSessions.reduce(
      (sum, s) => sum + (s.durationMinutes || 0),
      0,
    );
    const hasOpenSession = allSessions.some((s) => !s.checkOutTime);

    await prisma.staffAttendance.update({
      where: { id: parent.id },
      data: {
        checkOutTime: now,
        totalMinutes,
        status: hasOpenSession ? "checked_in" : "checked_out",
      },
    });

    return this._getFullRecord(parent.id, tenantId);
  }

  async getMyToday(tenantId, userId) {
    const teacher = await ensureEmployeeForUser(tenantId, userId);
    if (!teacher) {
      return null;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const parent = await prisma.staffAttendance.findFirst({
      where: { tenantId, teacherId: teacher.id, date: today },
      include: {
        teacher: {
          select: {
            id: true,
            fullName: true,
            employeeCode: true,
            employeeType: true,
            phone: true,
          },
        },
        sessions: { orderBy: { checkInTime: "asc" } },
      },
    });

    const campus = campusMeta(await loadCampusPin(tenantId));

    if (!parent) {
      return {
        status: "pending",
        teacher: {
          id: teacher.id,
          fullName: teacher.fullName,
          employeeCode: teacher.employeeCode,
          employeeType: teacher.employeeType,
          phone: teacher.phone,
        },
        sessions: [],
        totalMinutes: 0,
        campus,
      };
    }

    return { ...mapRecordOut(parent), campus };
  }

  // ---- CRUD (admin) ----

  async getById(id, tenantId) {
    return this._getFullRecord(id, tenantId);
  }

  async getAll(tenantId, filters = {}) {
    const where = { tenantId };

    if (filters.teacherId) where.teacherId = filters.teacherId;
    if (filters.status) where.status = filters.status;

    if (filters.date) {
      const d = new Date(filters.date);
      d.setHours(0, 0, 0, 0);
      where.date = d;
    }
    if (filters.dateFrom || filters.dateTo) {
      where.date = {};
      if (filters.dateFrom) {
        const from = new Date(filters.dateFrom);
        from.setHours(0, 0, 0, 0);
        where.date.gte = from;
      }
      if (filters.dateTo) {
        const to = new Date(filters.dateTo);
        to.setHours(0, 0, 0, 0);
        where.date.lte = to;
      }
    }

    const rows = await prisma.staffAttendance.findMany({
      where,
      include: {
        teacher: {
          select: { id: true, fullName: true, employeeCode: true, employeeType: true, phone: true },
        },
        sessions: { orderBy: { checkInTime: "asc" } },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    });

    return rows.map(mapRecordOut);
  }

  async getTodayAll(tenantId, filters = {}) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const employeeWhere = { tenantId, status: "active", deletedAt: null };
    if (filters.teacherId) employeeWhere.id = filters.teacherId;
    if (filters.employeeType) employeeWhere.employeeType = filters.employeeType;

    const employees = await prisma.teacher.findMany({
      where: employeeWhere,
      select: {
        id: true,
        fullName: true,
        employeeCode: true,
        employeeType: true,
        phone: true,
      },
      orderBy: { fullName: "asc" },
    });

    const records = await prisma.staffAttendance.findMany({
      where: { tenantId, date: today, teacherId: { in: employees.map((e) => e.id) } },
      include: {
        sessions: { orderBy: { checkInTime: "asc" } },
      },
    });
    const byEmployee = new Map(records.map((r) => [r.teacherId, r]));

    const rows = employees.map((employee) => {
      const record = byEmployee.get(employee.id);
      if (record) {
        return mapRecordOut({ ...record, teacher: employee });
      }
      return {
        id: `pending-${employee.id}`,
        tenantId,
        teacherId: employee.id,
        date: today,
        checkInTime: null,
        checkOutTime: null,
        status: "pending",
        totalMinutes: 0,
        sessionCount: 0,
        remarks: null,
        createdAt: null,
        updatedAt: null,
        teacher: employee,
        sessions: [],
      };
    });

    if (filters.status) {
      return rows.filter((r) => r.status === filters.status);
    }
    return rows;
  }

  async create(tenantId, data) {
    if (!data?.teacherId) throw new Error("Staff member is required.");
    if (!data?.date) throw new Error("Date is required.");

    const existing = await prisma.staffAttendance.findFirst({
      where: { tenantId, teacherId: data.teacherId, date: new Date(data.date) },
    });

    if (existing) {
      return this.update(existing.id, tenantId, data);
    }

    const created = await prisma.staffAttendance.create({
      data: {
        tenantId,
        teacherId: data.teacherId,
        date: new Date(data.date),
        status: data.status || "pending",
        totalMinutes: data.totalMinutes || 0,
        sessionCount: data.sessionCount || 0,
        remarks: data.remarks || null,
      },
      include: {
        teacher: { select: { id: true, fullName: true, employeeCode: true, employeeType: true, phone: true } },
        sessions: { orderBy: { checkInTime: "asc" } },
      },
    });

    return mapRecordOut(created);
  }

  async update(id, tenantId, data) {
    const existing = await prisma.staffAttendance.findFirst({ where: { id, tenantId } });
    if (!existing) return null;

    const toUpdate = {};
    if (data.status !== undefined) toUpdate.status = data.status;
    if (data.totalMinutes !== undefined) toUpdate.totalMinutes = data.totalMinutes;
    if (data.remarks !== undefined) toUpdate.remarks = data.remarks || null;

    if (Object.keys(toUpdate).length > 0) {
      await prisma.staffAttendance.update({ where: { id }, data: toUpdate });
    }

    return this._getFullRecord(id, tenantId);
  }

  async delete(id, tenantId) {
    const existing = await prisma.staffAttendance.findFirst({ where: { id, tenantId } });
    if (!existing) return null;

    await prisma.staffAttendanceSession.deleteMany({ where: { attendanceId: id, tenantId } });
    await prisma.staffAttendance.delete({ where: { id } });

    return mapRecordOut(existing);
  }

  // ---- Reports ----

  async getReport(tenantId, filters = {}) {
    const where = { tenantId };
    if (filters.teacherId) where.teacherId = filters.teacherId;
    if (filters.dateFrom || filters.dateTo) {
      where.date = {};
      if (filters.dateFrom) {
        const from = new Date(filters.dateFrom);
        from.setHours(0, 0, 0, 0);
        where.date.gte = from;
      }
      if (filters.dateTo) {
        const to = new Date(filters.dateTo);
        to.setHours(0, 0, 0, 0);
        where.date.lte = to;
      }
    }

    const records = await prisma.staffAttendance.findMany({
      where,
      include: {
        teacher: { select: { id: true, fullName: true, employeeCode: true, employeeType: true } },
      },
      orderBy: { date: "asc" },
    });

    const teacherMap = new Map();
    for (const r of records) {
      const tid = r.teacherId;
      if (!teacherMap.has(tid)) {
        teacherMap.set(tid, {
          teacher: r.teacher,
          totalDays: 0,
          checkedIn: 0,
          checkedOut: 0,
          absent: 0,
          onLeave: 0,
          pending: 0,
          totalMinutes: 0,
        });
      }
      const stats = teacherMap.get(tid);
      stats.totalDays++;
      stats.totalMinutes += r.totalMinutes || 0;
      switch (r.status) {
        case "checked_in": stats.checkedIn++; break;
        case "checked_out": stats.checkedOut++; break;
        case "absent": stats.absent++; break;
        case "on_leave": stats.onLeave++; break;
        default: stats.pending++; break;
      }
    }

    const summary = {
      totalRecords: records.length,
      presentAndCheckedOut: records.filter((r) => r.status === "checked_out").length,
      checkedInOnly: records.filter((r) => r.status === "checked_in").length,
      absent: records.filter((r) => r.status === "absent").length,
      onLeave: records.filter((r) => r.status === "on_leave").length,
      pending: records.filter((r) => r.status === "pending").length,
      totalMinutes: records.reduce((s, r) => s + (r.totalMinutes || 0), 0),
    };

    return { summary, perTeacher: Array.from(teacherMap.values()) };
  }

  async getEmployeeDetail(tenantId, teacherId, month, year) {
    const teacher = await prisma.teacher.findFirst({
      where: { id: teacherId, tenantId },
      select: {
        id: true,
        fullName: true,
        employeeCode: true,
        employeeType: true,
        phone: true,
        email: true,
      },
    });
    if (!teacher) return null;

    const start = new Date(year, month - 1, 1);
    start.setHours(0, 0, 0, 0);
    const end = new Date(year, month, 0);
    end.setHours(23, 59, 59, 999);

    const prevStart = new Date(year, month - 2, 1);
    prevStart.setHours(0, 0, 0, 0);
    const prevEnd = new Date(year, month - 1, 0);
    prevEnd.setHours(23, 59, 59, 999);

    const [records, previous] = await Promise.all([
      prisma.staffAttendance.findMany({
        where: { tenantId, teacherId, date: { gte: start, lte: end } },
        include: { sessions: { orderBy: { checkInTime: "asc" } } },
        orderBy: { date: "desc" },
      }),
      prisma.staffAttendance.findMany({
        where: { tenantId, teacherId, date: { gte: prevStart, lte: prevEnd } },
        select: { status: true },
      }),
    ]);

    const stats = {
      total: records.length,
      present: 0,
      checkedIn: 0,
      checkedOut: 0,
      absent: 0,
      onLeave: 0,
      pending: 0,
      late: 0,
      totalMinutes: 0,
      onCampusSessions: 0,
      offCampusSessions: 0,
    };

    const weekdayHours = [0, 0, 0, 0, 0, 0, 0];
    const weekdayDays = [0, 0, 0, 0, 0, 0, 0];
    let streak = 0;
    let bestStreak = 0;

    for (const record of [...records].reverse()) {
      stats.totalMinutes += record.totalMinutes || 0;
      if (record.status === "checked_in") stats.checkedIn += 1;
      else if (record.status === "checked_out") stats.checkedOut += 1;
      else if (record.status === "absent") stats.absent += 1;
      else if (record.status === "on_leave") stats.onLeave += 1;
      else stats.pending += 1;

      const attended = record.status === "checked_in" || record.status === "checked_out";
      if (attended) {
        stats.present += 1;
        streak += 1;
        bestStreak = Math.max(bestStreak, streak);
        const dow = new Date(record.date).getDay();
        weekdayHours[dow] += record.totalMinutes || 0;
        weekdayDays[dow] += 1;
      } else if (record.status !== "on_leave") {
        streak = 0;
      }

      const firstIn = record.sessions?.[0]?.checkInTime;
      if (attended && firstIn) {
        const istMinutes = firstIn.getUTCHours() * 60 + firstIn.getUTCMinutes() + 330;
        if (istMinutes >= 9 * 60 + 15) stats.late += 1;
      }
      for (const session of record.sessions || []) {
        if (session.checkInOnCampus === true) stats.onCampusSessions += 1;
        if (session.checkInOnCampus === false) stats.offCampusSessions += 1;
      }
    }

    const previousPresent = previous.filter(
      (r) => r.status === "checked_in" || r.status === "checked_out",
    ).length;
    const previousPct = previous.length
      ? Math.round((previousPresent / previous.length) * 100)
      : null;
    const attendancePercent = stats.total
      ? Math.round((stats.present / stats.total) * 100)
      : 0;

    return {
      employee: teacher,
      month,
      year,
      records: records.map(mapRecordOut),
      stats: {
        ...stats,
        attendancePercent,
        previousMonthPercent: previousPct,
        averageMinutes: stats.checkedOut
          ? Math.round(stats.totalMinutes / stats.checkedOut)
          : 0,
        longestPresentStreak: bestStreak,
        weekdayHours: weekdayHours.map((minutes, day) => ({
          day,
          minutes,
          days: weekdayDays[day],
        })),
      },
    };
  }

  // ---- Helpers ----

  async _getFullRecord(id, tenantId) {
    const row = await prisma.staffAttendance.findFirst({
      where: { id, tenantId },
      include: {
        teacher: {
          select: { id: true, fullName: true, employeeCode: true, employeeType: true, phone: true },
        },
        sessions: { orderBy: { checkInTime: "asc" } },
      },
    });
    return mapRecordOut(row);
  }
}

export default new StaffAttendanceService();