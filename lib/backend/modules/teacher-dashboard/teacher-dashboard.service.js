/**
 * Teacher home summary — sections, subjects, and today's timetable for the logged-in user.
 */

import { prisma } from '../../lib/prisma.js';

const JS_DAY_TO_ENUM = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function minutesNow(date = new Date()) {
  return date.getHours() * 60 + date.getMinutes();
}

function formatMinutes(mins) {
  if (mins == null || Number.isNaN(mins)) return null;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/**
 * Faculty attendance summary for the last N calendar days (default 30).
 * Present = checked_in | checked_out.
 * Leave days excluded from percentage denominator.
 * @param {string} tenantId
 * @param {string} teacherId
 * @param {number} [days]
 */
async function buildMyAttendance(tenantId, teacherId, days = 30) {
  const to = startOfDay();
  const from = startOfDay();
  from.setDate(from.getDate() - (days - 1));

  const records = await prisma.staffAttendance.findMany({
    where: {
      tenantId,
      teacherId,
      date: { gte: from, lte: to },
    },
    select: {
      date: true,
      status: true,
      totalMinutes: true,
      checkInTime: true,
      checkOutTime: true,
    },
    orderBy: { date: 'desc' },
  });

  let presentDays = 0;
  let absentDays = 0;
  let leaveDays = 0;
  let pendingDays = 0;
  let totalMinutes = 0;

  for (const r of records) {
    totalMinutes += r.totalMinutes || 0;
    switch (r.status) {
      case 'checked_in':
      case 'checked_out':
        presentDays++;
        break;
      case 'absent':
        absentDays++;
        break;
      case 'on_leave':
        leaveDays++;
        break;
      default:
        pendingDays++;
        break;
    }
  }

  // Denominator: days that count for % (present + absent + pending). Leave excluded.
  const countableDays = presentDays + absentDays + pendingDays;
  const percentage =
    countableDays > 0
      ? Math.round((presentDays / countableDays) * 1000) / 10
      : null;

  const todayRec = records.find((r) => {
    const d = startOfDay(new Date(r.date));
    return d.getTime() === to.getTime();
  });

  return {
    periodLabel: `Last ${days} days`,
    periodDays: days,
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
    presentDays,
    absentDays,
    leaveDays,
    pendingDays,
    recordedDays: records.length,
    countableDays,
    totalMinutes,
    percentage,
    todayStatus: todayRec?.status ?? null,
    todayCheckIn: todayRec?.checkInTime ?? null,
    todayCheckOut: todayRec?.checkOutTime ?? null,
  };
}

const emptyAttendance = (days = 30) => {
  const to = startOfDay();
  const from = startOfDay();
  from.setDate(from.getDate() - (days - 1));
  return {
    periodLabel: `Last ${days} days`,
    periodDays: days,
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
    presentDays: 0,
    absentDays: 0,
    leaveDays: 0,
    pendingDays: 0,
    recordedDays: 0,
    countableDays: 0,
    totalMinutes: 0,
    percentage: null,
    todayStatus: null,
    todayCheckIn: null,
    todayCheckOut: null,
  };
};

class TeacherDashboardService {
  /**
   * @param {string} tenantId
   * @param {string} userId
   */
  async getMyHome(tenantId, userId) {
    if (!tenantId || !userId) {
      throw new Error('Authentication required.');
    }

    const teacher = await prisma.teacher.findFirst({
      where: {
        tenantId,
        userId,
        deletedAt: null,
      },
      select: {
        id: true,
        fullName: true,
        employeeCode: true,
        email: true,
        status: true,
        employeeType: true,
      },
    });

    const academicYear = await prisma.academicYear.findFirst({
      where: { tenantId, status: 'active' },
      select: {
        id: true,
        name: true,
        startDate: true,
        endDate: true,
        status: true,
      },
      orderBy: { startDate: 'desc' },
    });

    if (!teacher) {
      return {
        teacher: null,
        hasTeachingAssignments: false,
        academicYear,
        myAttendance: emptyAttendance(),
        sections: [],
        today: {
          dayOfWeek: JS_DAY_TO_ENUM[new Date().getDay()],
          periods: [],
          nextPeriod: null,
          remainingCount: 0,
        },
      };
    }

    const myAttendance = await buildMyAttendance(tenantId, teacher.id, 30);

    if (!academicYear) {
      return {
        teacher: {
          id: teacher.id,
          fullName: teacher.fullName,
          employeeCode: teacher.employeeCode,
          status: teacher.status,
        },
        hasTeachingAssignments: false,
        academicYear: null,
        myAttendance,
        sections: [],
        today: {
          dayOfWeek: JS_DAY_TO_ENUM[new Date().getDay()],
          periods: [],
          nextPeriod: null,
          remainingCount: 0,
        },
      };
    }

    const assignments = await prisma.teacherAssignment.findMany({
      where: {
        tenantId,
        teacherId: teacher.id,
        academicYearId: academicYear.id,
      },
      include: {
        sectionSubject: {
          include: {
            section: {
              select: {
                id: true,
                sectionName: true,
                gradeId: true,
                grade: {
                  select: { id: true, gradeName: true, courseId: true },
                },
              },
            },
            subject: {
              select: { id: true, subjectName: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    /** @type {Map<string, any>} */
    const sectionMap = new Map();
    const sectionSubjectIds = [];

    for (const a of assignments) {
      const ss = a.sectionSubject;
      if (!ss?.section) continue;
      sectionSubjectIds.push(ss.id);

      const sectionId = ss.section.id;
      if (!sectionMap.has(sectionId)) {
        sectionMap.set(sectionId, {
          sectionId,
          sectionName: ss.section.sectionName,
          gradeId: ss.section.gradeId,
          gradeName: ss.section.grade?.gradeName ?? null,
          isClassTeacher: false,
          subjects: [],
          studentCount: 0,
        });
      }
      const row = sectionMap.get(sectionId);
      if (a.role === 'class_teacher') row.isClassTeacher = true;
      row.subjects.push({
        assignmentId: a.id,
        sectionSubjectId: ss.id,
        subjectId: ss.subjectId,
        subjectName: ss.subject?.subjectName ?? 'Subject',
        role: a.role,
        isElective: Boolean(ss.isElective),
      });
    }

    const sectionIds = [...sectionMap.keys()];
    if (sectionIds.length) {
      const counts = await prisma.studentEnrollment.groupBy({
        by: ['sectionId'],
        where: {
          tenantId,
          academicYearId: academicYear.id,
          sectionId: { in: sectionIds },
          status: 'active',
        },
        _count: { _all: true },
      });
      for (const c of counts) {
        const row = sectionMap.get(c.sectionId);
        if (row) row.studentCount = c._count._all;
      }
    }

    const sections = [...sectionMap.values()].sort((a, b) => {
      const g = (a.gradeName || '').localeCompare(b.gradeName || '');
      if (g !== 0) return g;
      return (a.sectionName || '').localeCompare(b.sectionName || '');
    });

    const dayOfWeek = JS_DAY_TO_ENUM[new Date().getDay()];
    let todayPeriods = [];

    if (assignments.length) {
      const assignmentIds = assignments.map((a) => a.id);
      const entries = await prisma.timetableEntry.findMany({
        where: {
          tenantId,
          academicYearId: academicYear.id,
          dayOfWeek,
          OR: [
            { teacherAssignmentId: { in: assignmentIds } },
            ...(sectionSubjectIds.length
              ? [{ sectionSubjectId: { in: sectionSubjectIds }, teacherAssignmentId: null }]
              : []),
          ],
        },
        include: {
          period: {
            select: {
              id: true,
              name: true,
              startTime: true,
              endTime: true,
              sortOrder: true,
              type: true,
            },
          },
          sectionSubject: {
            include: {
              section: {
                select: {
                  id: true,
                  sectionName: true,
                  grade: { select: { gradeName: true } },
                },
              },
              subject: { select: { id: true, subjectName: true } },
            },
          },
        },
      });

      // Prefer rows linked to this teacher's assignments; drop unassigned duplicates
      const byPeriod = new Map();
      for (const e of entries) {
        const linked =
          e.teacherAssignmentId && assignmentIds.includes(e.teacherAssignmentId);
        const key = e.periodId;
        const existing = byPeriod.get(key);
        if (!existing || (linked && !existing._linked)) {
          byPeriod.set(key, { ...e, _linked: linked });
        }
      }

      todayPeriods = [...byPeriod.values()]
        .sort(
          (a, b) =>
            (a.period?.sortOrder ?? 0) - (b.period?.sortOrder ?? 0) ||
            (a.period?.startTime ?? 0) - (b.period?.startTime ?? 0),
        )
        .map((e) => ({
          entryId: e.id,
          periodId: e.periodId,
          periodName: e.period?.name ?? null,
          startTime: e.period?.startTime ?? null,
          endTime: e.period?.endTime ?? null,
          startLabel: formatMinutes(e.period?.startTime),
          endLabel: formatMinutes(e.period?.endTime),
          room: e.room ?? null,
          sectionId: e.sectionSubject?.section?.id ?? null,
          sectionName: e.sectionSubject?.section?.sectionName ?? null,
          gradeName: e.sectionSubject?.section?.grade?.gradeName ?? null,
          subjectId: e.sectionSubject?.subject?.id ?? null,
          subjectName: e.sectionSubject?.subject?.subjectName ?? null,
        }));
    }

    const nowMins = minutesNow();
    let nextPeriod = null;
    let remainingCount = 0;
    for (const p of todayPeriods) {
      const end = p.endTime ?? p.startTime;
      if (end != null && end > nowMins) {
        remainingCount++;
        if (!nextPeriod) nextPeriod = p;
      }
    }

    return {
      teacher: {
        id: teacher.id,
        fullName: teacher.fullName,
        employeeCode: teacher.employeeCode,
        status: teacher.status,
      },
      hasTeachingAssignments: assignments.length > 0,
      academicYear: {
        id: academicYear.id,
        name: academicYear.name,
      },
      myAttendance,
      sections,
      today: {
        dayOfWeek,
        periods: todayPeriods,
        nextPeriod,
        remainingCount,
      },
    };
  }
}

export default new TeacherDashboardService();
