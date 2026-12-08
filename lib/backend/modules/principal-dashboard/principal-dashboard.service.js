/**
 * Principal / school-head home — school pulse KPIs (real aggregates only).
 */

import { comparison, monthComparisonWindow } from './comparison-utils.js';
import { prisma } from '../../lib/prisma.js';
import TeacherDashboardService from '../teacher-dashboard/teacher-dashboard.service.js';

function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function startOfMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
}

function money(n) {
  const v = Number(n || 0);
  if (!Number.isFinite(v)) return 0;
  return Math.round(v * 100) / 100;
}

function pct(num, den) {
  if (!den || den <= 0) return null;
  return Math.round((num / den) * 1000) / 10;
}

class PrincipalDashboardService {
  /**
   * @param {string} tenantId
   * @param {string} userId
   */
  async getHome(tenantId, userId) {
    if (!tenantId) throw new Error('Tenant context required.');

    const today = startOfDay();
    const monthStart = startOfMonth();

    const [academicYear, tenant] = await Promise.all([
      prisma.academicYear.findFirst({
        where: { tenantId, status: 'active' },
        select: { id: true, name: true, startDate: true, endDate: true },
        orderBy: { startDate: 'desc' },
      }),
      prisma.tenant.findFirst({
        where: { id: tenantId },
        select: { id: true, schoolName: true },
      }),
    ]);

    const [
      studentsActive,
      staffActive,
      leavePending,
      feesMonth,
      studentAttendanceToday,
      myTeaching,
    ] = await Promise.all([
      prisma.student
        .count({ where: { tenantId, status: 'active', deletedAt: null } })
        .catch(() => 0),
      prisma.teacher
        .count({ where: { tenantId, status: 'active', deletedAt: null } })
        .catch(() => 0),
      prisma.leaveRequest
        .count({ where: { tenantId, status: 'pending' } })
        .catch(() => 0),
      this._feesThisMonth(tenantId, monthStart).catch(() => ({
        amountCollected: 0,
        paymentCount: 0,
      })),
      this._studentAttendanceToday(tenantId, today).catch(() => ({
        present: 0,
        absent: 0,
        other: 0,
        marked: 0,
        sessions: 0,
        percentage: null,
      })),
      userId
        ? TeacherDashboardService.getMyHome(tenantId, userId).catch(() => null)
        : Promise.resolve(null),
    ]);

    const staffToday = await this._staffAttendanceToday(
      tenantId,
      today,
      staffActive,
    ).catch(() => ({
      present: 0,
      absent: 0,
      onLeave: 0,
      pending: 0,
      recorded: 0,
      percentage: null,
    }));

    // Six tenant-scoped monthly aggregates; no schema changes or synthetic history.
    const feeHistory = await Promise.all(Array.from({ length: 6 }, async (_, index) => {
      const from = new Date(monthStart.getFullYear(), monthStart.getMonth() - 5 + index, 1);
      const until = new Date(from.getFullYear(), from.getMonth() + 1, 1);
      const aggregate = await prisma.feePayment.aggregate({
        where: { tenantId, paymentDate: { gte: from, lt: until, lte: new Date() }, status: { in: ['paid', 'partial'] } },
        _sum: { amountPaid: true },
      });
      return { name: from.toLocaleDateString('en-IN', { month: 'short' }), value: money(aggregate._sum?.amountPaid) };
    })).catch(() => null);

    const comparisons = await this._comparisons(tenantId, {
      today, studentAttendanceToday, staffToday,
    });

    const myClasses =
      myTeaching?.hasTeachingAssignments && myTeaching.sections?.length
        ? {
            hasAssignments: true,
            sections: myTeaching.sections.slice(0, 6).map((s) => ({
              sectionId: s.sectionId,
              sectionName: s.sectionName,
              gradeName: s.gradeName,
              studentCount: s.studentCount,
              isClassTeacher: s.isClassTeacher,
              subjectCount: s.subjects?.length ?? 0,
            })),
            academicYear: myTeaching.academicYear,
          }
        : {
            hasAssignments: false,
            sections: [],
            academicYear: myTeaching?.academicYear ?? null,
          };

    const alerts = [];
    if (leavePending > 0) {
      alerts.push({
        id: 'leave-pending',
        severity: leavePending > 10 ? 'high' : 'medium',
        title: `${leavePending} leave request${leavePending === 1 ? '' : 's'} pending`,
        href: '/leave',
        action: 'Review leave',
      });
    }
    if (
      staffToday.percentage != null &&
      staffToday.percentage < 85 &&
      staffToday.recorded > 0
    ) {
      alerts.push({
        id: 'staff-attendance-low',
        severity: 'medium',
        title: `Staff attendance today ${staffToday.percentage}%`,
        href: '/staff-attendance',
        action: 'View staff attendance',
      });
    }
    if (
      studentAttendanceToday.percentage != null &&
      studentAttendanceToday.percentage < 85 &&
      studentAttendanceToday.marked > 0
    ) {
      alerts.push({
        id: 'student-attendance-low',
        severity: 'medium',
        title: `Student attendance today ${studentAttendanceToday.percentage}%`,
        href: '/attendance',
        action: 'View attendance',
      });
    }
    if (studentAttendanceToday.sessions === 0) {
      alerts.push({
        id: 'no-student-attendance',
        severity: 'low',
        title: 'No student attendance sessions marked yet today',
        href: '/attendance',
        action: 'Mark attendance',
      });
    }

    return {
      school: {
        id: tenant?.id ?? tenantId,
        schoolName: tenant?.schoolName ?? null,
      },
      academicYear,
      generatedAt: new Date().toISOString(),
      feeHistory,
      comparisons,
      kpis: {
        studentsActive,
        staffActive,
        leavePending,
        feesMonth: {
          amountCollected: feesMonth.amountCollected,
          paymentCount: feesMonth.paymentCount,
          monthStart: monthStart.toISOString().slice(0, 10),
        },
        staffAttendanceToday: {
          ...staffToday,
          activeStaff: staffActive,
        },
        studentAttendanceToday,
      },
      alerts,
      myClasses,
      quickLinks: [
        { title: 'Students', href: '/students', permission: 'students:read' },
        { title: 'Staff', href: '/teachers', permission: 'teachers:read' },
        {
          title: 'Attendance',
          href: '/attendance',
          permission: 'attendance:read',
        },
        {
          title: 'Staff attendance',
          href: '/staff-attendance',
          permission: 'staff-attendance:read',
        },
        { title: 'Leave', href: '/leave', permission: 'leave:read' },
        {
          title: 'Fee payments',
          href: '/fee-payments',
          permission: 'fee-payments:read',
        },
        { title: 'Exams', href: '/exams', permission: 'exams:read' },
        {
          title: 'Timetable',
          href: '/timetable',
          permission: 'timetable:read',
        },
      ],
    };
  }

  async _comparisons(tenantId, { today, studentAttendanceToday, staffToday }) {
    const now = new Date();
    const window = monthComparisonWindow(now);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);
    const twoWeeksAgo = new Date(today);
    twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
    const countProfiles = async (model) => Promise.all([
      prisma[model].count({ where: { tenantId, deletedAt: null, createdAt: { gte: window.currentStart, lte: window.currentEnd } } }),
      prisma[model].count({ where: { tenantId, deletedAt: null, createdAt: { gte: window.previousStart, lt: window.previousEnd } } }),
    ]);
    const [students, staff, previousAttendance, previousStaff, fees, requests] = await Promise.all([
      countProfiles('student').catch(() => null),
      countProfiles('teacher').catch(() => null),
      this._studentAttendanceToday(tenantId, weekAgo).catch(() => null),
      this._staffAttendanceToday(tenantId, weekAgo, 0).catch(() => null),
      Promise.all([
        prisma.feePayment.aggregate({ where: { tenantId, status: { in: ['paid', 'partial'] }, paymentDate: { gte: window.currentStart, lte: window.currentEnd } }, _sum: { amountPaid: true } }),
        prisma.feePayment.aggregate({ where: { tenantId, status: { in: ['paid', 'partial'] }, paymentDate: { gte: window.previousStart, lt: window.previousEnd } }, _sum: { amountPaid: true } }),
      ]).catch(() => null),
      Promise.all([
        prisma.leaveRequest.count({ where: { tenantId, deletedAt: null, submittedAt: { gte: weekAgo, lt: today } } }),
        prisma.leaveRequest.count({ where: { tenantId, deletedAt: null, submittedAt: { gte: twoWeeksAgo, lt: weekAgo } } }),
      ]).catch(() => null),
    ]);
    const profileTrend = (counts, noun) => comparison(counts?.[0] ?? null, counts?.[1] ?? null, {
      unit: '', label: 'new profiles vs last month',
      description: `Difference in new ${noun} profiles over matching month-to-date periods; not a historical active-headcount comparison.`,
    });
    return {
      students: profileTrend(students, 'student'),
      staff: profileTrend(staff, 'staff'),
      studentAttendance: comparison(studentAttendanceToday.percentage, previousAttendance?.percentage ?? null, {
        unit: 'pp', label: 'vs same day last week', description: 'Percentage-point change in recorded student attendance compared with the same weekday last week.',
      }),
      staffAttendance: comparison(staffToday.recorded ? staffToday.present : null, previousStaff?.recorded ? previousStaff.present : null, {
        unit: '', label: 'present vs last week', description: 'Difference in staff present compared with the same weekday last week.',
      }),
      fees: comparison(fees ? money(fees[0]._sum?.amountPaid) : null, fees ? money(fees[1]._sum?.amountPaid) : null, {
        label: 'vs last month · same period', description: 'Percentage change in fee collection over matching month-to-date periods. A zero previous collection has no percentage baseline.',
      }),
      leave: comparison(requests?.[0] ?? null, requests?.[1] ?? null, {
        unit: '', positiveIsGood: false, label: 'requests vs last week', description: 'Change in submitted leave requests across the last two complete seven-day periods; not a historical pending-backlog comparison.',
      }),
    };
  }

  async _staffAttendanceToday(tenantId, today, activeStaff) {
    const records = await prisma.staffAttendance.findMany({
      where: { tenantId, date: today },
      select: { status: true },
    });

    let present = 0;
    let absent = 0;
    let onLeave = 0;
    let pending = 0;
    for (const r of records) {
      switch (r.status) {
        case 'checked_in':
        case 'checked_out':
          present++;
          break;
        case 'absent':
          absent++;
          break;
        case 'on_leave':
          onLeave++;
          break;
        default:
          pending++;
          break;
      }
    }

    const den =
      activeStaff > 0
        ? Math.max(activeStaff - onLeave, 0)
        : present + absent + pending;

    return {
      present,
      absent,
      onLeave,
      pending,
      recorded: records.length,
      percentage: pct(present, den),
    };
  }

  async _feesThisMonth(tenantId, monthStart) {
    const now = new Date();
    const agg = await prisma.feePayment.aggregate({
      where: {
        tenantId,
        paymentDate: { gte: monthStart, lte: now },
        status: { in: ['paid', 'partial'] },
      },
      _sum: { amountPaid: true },
      _count: { _all: true },
    });

    return {
      amountCollected: money(agg._sum?.amountPaid),
      paymentCount: agg._count?._all ?? 0,
    };
  }

  async _studentAttendanceToday(tenantId, today) {
    const sessions = await prisma.attendanceSession.findMany({
      where: { tenantId, date: today },
      select: { id: true },
    });
    if (!sessions.length) {
      return {
        present: 0,
        absent: 0,
        other: 0,
        marked: 0,
        sessions: 0,
        percentage: null,
      };
    }

    const sessionIds = sessions.map((s) => s.id);
    const grouped = await prisma.attendanceMark.groupBy({
      by: ['status'],
      where: { tenantId, sessionId: { in: sessionIds } },
      _count: { _all: true },
    });

    let present = 0;
    let absent = 0;
    let other = 0;
    for (const g of grouped) {
      const c = g._count._all;
      if (
        g.status === 'present' ||
        g.status === 'late' ||
        g.status === 'half_day'
      ) {
        present += c;
      } else if (g.status === 'absent') {
        absent += c;
      } else {
        other += c;
      }
    }
    const marked = present + absent + other;
    return {
      present,
      absent,
      other,
      marked,
      sessions: sessions.length,
      percentage: pct(present, marked),
    };
  }
}

export default new PrincipalDashboardService();
