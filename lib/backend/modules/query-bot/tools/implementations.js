/**
 * Fixed Prisma implementations for ZAI MVP tools.
 * All queries force tenantId and respect ZaiContext scopes.
 */

import { prisma } from '../../../lib/prisma.js';
import {
  studentWhere,
  sectionWhere,
  tenantWhere,
  currentMonthRange,
  todayRange,
  toolSuccess,
  toolFail,
  extractAmount,
  markdownSummary,
} from './helpers.js';
import { computeFeeTotals, computeBalance } from '../../fees/fee-totals.js';

const TAKE = 200;

/**
 * @param {import('../context.js').ZaiContext} ctx
 * @param {Record<string, unknown>} slots
 */
export async function studentsInSection(ctx, slots) {
  const sectionId = slots.sectionId ? String(slots.sectionId) : null;
  const gradeId = slots.gradeId ? String(slots.gradeId) : null;
  if (!sectionId && !gradeId) {
    return toolFail('I need a class or section to list students. Try “students in Class 6” or “students in Class 6 Section A”.');
  }

  const t0 = Date.now();
  const where = studentWhere(ctx, {
    ...(sectionId ? { sectionId } : {}),
    ...(gradeId ? { gradeId } : {}),
  });

  const rows = await prisma.student.findMany({
    where,
    take: TAKE,
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    select: {
      id: true,
      firstName: true,
      lastName: true,
      admissionNumber: true,
      grade: { select: { gradeName: true } },
      section: { select: { sectionName: true } },
      enrollments: {
        where: {
          status: 'active',
          ...(ctx.academicYearId ? { academicYearId: ctx.academicYearId } : {}),
        },
        take: 1,
        select: { rollNumber: true },
      },
    },
  });

  const data = rows.map((s) => ({
    name: `${s.firstName} ${s.lastName}`.trim(),
    admissionNumber: s.admissionNumber,
    rollNumber: s.enrollments?.[0]?.rollNumber || null,
    grade: s.grade?.gradeName || null,
    section: s.section?.sectionName || null,
  }));

  return toolSuccess({
    summary:
      data.length === 0
        ? 'No students found in that class or section that you can access.'
        : `Found ${data.length} student${data.length === 1 ? '' : 's'}${gradeId && !sectionId ? ' in that grade' : ' in the section'}.`,
    data,
    columns: ['Name', 'Admission Number', 'Roll Number', 'Grade', 'Section'],
    rowCount: data.length,
    queryTimeMs: Date.now() - t0,
    queryUsed: { tool: 'students_in_section', sectionId, gradeId, take: TAKE },
  });
}

/**
 * @param {import('../context.js').ZaiContext} ctx
 * @param {Record<string, unknown>} slots
 */
export async function studentByAdmission(ctx, slots) {
  const studentId = slots.studentId ? String(slots.studentId) : null;
  const admission = slots.admissionNumber ? String(slots.admissionNumber) : null;
  if (!studentId && !admission) {
    return toolFail('I need a student name or admission number. Try “student ADM-1024”.');
  }

  const t0 = Date.now();
  const where = studentWhere(ctx);
  if (studentId) where.id = studentId;
  else {
    where.OR = [
      { admissionNumber: { equals: admission, mode: 'insensitive' } },
      { admissionNumber: { contains: admission.replace(/^ADM-?/i, ''), mode: 'insensitive' } },
    ];
  }

  const s = await prisma.student.findFirst({
    where,
    select: {
      id: true,
      firstName: true,
      middleName: true,
      lastName: true,
      admissionNumber: true,
      gender: true,
      dateOfBirth: true,
      status: true,
      grade: { select: { gradeName: true } },
      section: { select: { sectionName: true } },
      enrollments: {
        where: { status: 'active' },
        take: 1,
        select: { rollNumber: true, status: true },
      },
    },
  });

  if (!s) {
    return toolSuccess({
      summary: 'No matching student found that you can access.',
      data: [],
      columns: [],
      rowCount: 0,
      queryTimeMs: Date.now() - t0,
      queryUsed: { tool: 'student_by_admission' },
    });
  }

  const data = [
    {
      name: [s.firstName, s.middleName, s.lastName].filter(Boolean).join(' '),
      admissionNumber: s.admissionNumber,
      rollNumber: s.enrollments?.[0]?.rollNumber || null,
      grade: s.grade?.gradeName || null,
      section: s.section?.sectionName || null,
      gender: s.gender,
      status: s.status,
    },
  ];

  return toolSuccess({
    summary: `Found student ${data[0].name}${data[0].admissionNumber ? ` (${data[0].admissionNumber})` : ''}.`,
    data,
    columns: ['Name', 'Admission Number', 'Roll Number', 'Grade', 'Section', 'Gender', 'Status'],
    rowCount: 1,
    queryTimeMs: Date.now() - t0,
    queryUsed: { tool: 'student_by_admission', studentId: s.id },
  });
}

/**
 * @param {import('../context.js').ZaiContext} ctx
 * @param {Record<string, unknown>} slots
 */
export async function countStudentsByGrade(ctx, slots) {
  const t0 = Date.now();
  const where = studentWhere(ctx);
  if (slots.gradeId) where.gradeId = String(slots.gradeId);

  const grouped = await prisma.student.groupBy({
    by: ['gradeId'],
    where,
    _count: { id: true },
  });

  const gradeIds = grouped.map((g) => g.gradeId).filter(Boolean);
  const grades = gradeIds.length
    ? await prisma.grade.findMany({
        where: { tenantId: ctx.tenantId, id: { in: gradeIds } },
        select: { id: true, gradeName: true },
      })
    : [];
  const nameById = Object.fromEntries(grades.map((g) => [g.id, g.gradeName]));

  const data = grouped
    .map((g) => ({
      grade: nameById[g.gradeId] || g.gradeId,
      studentCount: g._count.id,
    }))
    .sort((a, b) => String(a.grade).localeCompare(String(b.grade)));

  const total = data.reduce((sum, r) => sum + r.studentCount, 0);
  return toolSuccess({
    summary:
      data.length === 0
        ? 'No enrolled students found for your access scope.'
        : `Counted ${total} student${total === 1 ? '' : 's'} across ${data.length} grade${data.length === 1 ? '' : 's'}.`,
    data,
    columns: ['Grade', 'Student Count'],
    rowCount: data.length,
    queryTimeMs: Date.now() - t0,
    queryUsed: { tool: 'count_students_by_grade' },
  });
}

/**
 * @param {import('../context.js').ZaiContext} ctx
 * @param {Record<string, unknown>} slots
 */
export async function attendanceTodayCount(ctx, slots) {
  const t0 = Date.now();
  const { gte, lte } = todayRange();
  const sessionWhere = {
    ...tenantWhere(ctx),
    date: { gte, lte },
  };
  if (slots.sectionId) {
    sessionWhere.sectionId = String(slots.sectionId);
  } else if (ctx.scopes?.unrestrictedSections === false) {
    sessionWhere.sectionId = { in: ctx.scopes.sectionIds || [] };
  }

  const marksWhere = {
    ...tenantWhere(ctx),
    status: 'present',
    session: sessionWhere,
  };
  if (ctx.scopes?.unrestrictedStudents === false) {
    marksWhere.enrollment = { studentId: { in: ctx.scopes.studentIds || [] } };
  }

  const present = await prisma.attendanceMark.count({ where: marksWhere });
  const total = await prisma.attendanceMark.count({
    where: {
      ...tenantWhere(ctx),
      session: sessionWhere,
      ...(ctx.scopes?.unrestrictedStudents === false
        ? { enrollment: { studentId: { in: ctx.scopes.studentIds || [] } } }
        : {}),
    },
  });

  const data = [
    {
      date: gte.toISOString().slice(0, 10),
      present,
      marked: total,
      absentOrOther: Math.max(0, total - present),
    },
  ];

  return toolSuccess({
    summary:
      total === 0
        ? 'No attendance marks found for today in your scope.'
        : `Today: ${present} present out of ${total} marked.`,
    data,
    columns: ['Date', 'Present', 'Marked', 'Absent Or Other'],
    rowCount: 1,
    queryTimeMs: Date.now() - t0,
    queryUsed: { tool: 'attendance_today_count', sectionId: slots.sectionId || null },
  });
}

/**
 * @param {import('../context.js').ZaiContext} ctx
 * @param {Record<string, unknown>} slots
 */
export async function studentAttendanceSummary(ctx, slots) {
  const studentId = slots.studentId ? String(slots.studentId) : null;
  if (!studentId) {
    return toolFail('I need a student for attendance summary. Name them or use an admission number.');
  }

  // Scope check
  if (
    ctx.scopes?.unrestrictedStudents === false &&
    !(ctx.scopes.studentIds || []).includes(studentId)
  ) {
    return toolFail("You don't have access to that student's attendance.");
  }

  const t0 = Date.now();
  const { gte, lte } = currentMonthRange();

  const marks = await prisma.attendanceMark.findMany({
    where: {
      ...tenantWhere(ctx),
      enrollment: { studentId },
      session: { date: { gte, lte } },
    },
    select: { status: true },
    take: 5000,
  });

  const counts = { present: 0, absent: 0, late: 0, other: 0 };
  for (const m of marks) {
    if (m.status === 'present') counts.present += 1;
    else if (m.status === 'absent') counts.absent += 1;
    else if (m.status === 'late') counts.late += 1;
    else counts.other += 1;
  }
  const total = marks.length;
  const pct = total ? Math.round((counts.present / total) * 1000) / 10 : 0;

  const student = await prisma.student.findFirst({
    where: studentWhere(ctx, { id: studentId }),
    select: { firstName: true, lastName: true, admissionNumber: true },
  });
  const name = student
    ? `${student.firstName} ${student.lastName}`.trim()
    : 'Student';

  const data = [
    {
      student: name,
      admissionNumber: student?.admissionNumber || null,
      period: 'This month',
      present: counts.present,
      absent: counts.absent,
      late: counts.late,
      totalMarked: total,
      attendancePercent: pct,
    },
  ];

  return toolSuccess({
    summary:
      total === 0
        ? `No attendance marks this month for ${name}.`
        : `${name}: ${pct}% attendance this month (${counts.present} present / ${total} marked).`,
    data,
    columns: [
      'Student',
      'Admission Number',
      'Period',
      'Present',
      'Absent',
      'Late',
      'Total Marked',
      'Attendance Percent',
    ],
    rowCount: 1,
    queryTimeMs: Date.now() - t0,
    queryUsed: { tool: 'student_attendance_summary', studentId },
  });
}

/**
 * @param {import('../context.js').ZaiContext} ctx
 * @param {Record<string, unknown>} slots
 */
export async function sectionAttendanceOnDate(ctx, slots) {
  const sectionId = slots.sectionId ? String(slots.sectionId) : null;
  if (!sectionId) {
    return toolFail('I need a section for attendance. Try “attendance for section A today”.');
  }

  const t0 = Date.now();
  const { gte, lte } = todayRange();

  const marks = await prisma.attendanceMark.findMany({
    where: {
      ...tenantWhere(ctx),
      session: {
        sectionId,
        date: { gte, lte },
      },
      ...(ctx.scopes?.unrestrictedStudents === false
        ? { enrollment: { studentId: { in: ctx.scopes.studentIds || [] } } }
        : {}),
    },
    take: TAKE,
    select: {
      status: true,
      enrollment: {
        select: {
          rollNumber: true,
          student: {
            select: { firstName: true, lastName: true, admissionNumber: true },
          },
        },
      },
    },
  });

  const data = marks.map((m) => ({
    name: `${m.enrollment?.student?.firstName || ''} ${m.enrollment?.student?.lastName || ''}`.trim(),
    admissionNumber: m.enrollment?.student?.admissionNumber || null,
    rollNumber: m.enrollment?.rollNumber || null,
    status: m.status,
  }));

  return toolSuccess({
    summary:
      data.length === 0
        ? 'No attendance marks for that section today.'
        : `Section attendance today: ${data.length} mark${data.length === 1 ? '' : 's'}.`,
    data,
    columns: ['Name', 'Admission Number', 'Roll Number', 'Status'],
    rowCount: data.length,
    queryTimeMs: Date.now() - t0,
    queryUsed: { tool: 'section_attendance_on_date', sectionId },
  });
}

/**
 * @param {import('../context.js').ZaiContext} ctx
 * @param {Record<string, unknown>} slots
 * @param {string} [question]
 */
export async function feePaymentsAboveAmount(ctx, slots, question = '') {
  const amount = slots.amount != null ? Number(slots.amount) : extractAmount(question) || 5000;
  const t0 = Date.now();
  const { gte, lte } = currentMonthRange();

  const where = {
    ...tenantWhere(ctx),
    amountPaid: { gte: amount },
    paymentDate: { gte, lte },
  };
  if (ctx.scopes?.unrestrictedStudents === false) {
    where.studentFee = {
      enrollment: { studentId: { in: ctx.scopes.studentIds || [] } },
    };
  }

  const rows = await prisma.feePayment.findMany({
    where,
    take: TAKE,
    orderBy: { paymentDate: 'desc' },
    select: {
      amountPaid: true,
      paymentDate: true,
      status: true,
      paymentMethod: true,
      studentFee: {
        select: {
          enrollment: {
            select: {
              student: {
                select: { firstName: true, lastName: true, admissionNumber: true },
              },
            },
          },
        },
      },
    },
  });

  const data = rows.map((p) => {
    const st = p.studentFee?.enrollment?.student;
    return {
      student: st ? `${st.firstName} ${st.lastName}`.trim() : null,
      admissionNumber: st?.admissionNumber || null,
      amountPaid: Number(p.amountPaid),
      paymentDate: p.paymentDate,
      status: p.status,
      method: p.paymentMethod,
    };
  });

  return toolSuccess({
    summary:
      data.length === 0
        ? `No fee payments ≥ ${amount} this month in your scope.`
        : `Found ${data.length} fee payment${data.length === 1 ? '' : 's'} ≥ ${amount} this month.`,
    data,
    columns: ['Student', 'Admission Number', 'Amount Paid', 'Payment Date', 'Status', 'Method'],
    rowCount: data.length,
    queryTimeMs: Date.now() - t0,
    queryUsed: { tool: 'fee_payments_above_amount', amount },
  });
}

/**
 * @param {import('../context.js').ZaiContext} ctx
 * @param {Record<string, unknown>} slots
 */
export async function pendingFeesForStudent(ctx, slots) {
  const studentId = slots.studentId ? String(slots.studentId) : null;
  if (!studentId) {
    return toolFail('I need a student for pending fees. Name them or use an admission number.');
  }
  if (
    ctx.scopes?.unrestrictedStudents === false &&
    !(ctx.scopes.studentIds || []).includes(studentId)
  ) {
    return toolFail("You don't have access to that student's fees.");
  }

  const t0 = Date.now();
  const fees = await prisma.studentFee.findMany({
    where: {
      ...tenantWhere(ctx),
      enrollment: { studentId },
    },
    take: 20,
    select: {
      id: true,
      totalNegotiatedFee: true,
      totalActualFee: true,
      payments: {
        select: { amountPaid: true, status: true, refunds: { select: { amount: true } } },
      },
      enrollment: {
        select: {
          student: {
            select: { firstName: true, lastName: true, admissionNumber: true },
          },
        },
      },
    },
  });

  const data = fees.map((f) => {
    const { netPaid } = computeFeeTotals(f.payments || []);
    const total = Number(f.totalNegotiatedFee || f.totalActualFee || 0);
    const pending = Math.max(0, computeBalance(f.totalNegotiatedFee || f.totalActualFee, f.payments));
    const paid = netPaid;
    const st = f.enrollment?.student;
    return {
      student: st ? `${st.firstName} ${st.lastName}`.trim() : null,
      admissionNumber: st?.admissionNumber || null,
      totalFee: total,
      paid,
      pending,
    };
  });

  const pendingTotal = data.reduce((s, r) => s + r.pending, 0);
  return toolSuccess({
    summary:
      data.length === 0
        ? 'No fee records found for that student.'
        : pendingTotal <= 0
          ? 'No pending fees for that student.'
          : `Pending fees total ₹${pendingTotal.toLocaleString()}.`,
    data,
    columns: ['Student', 'Admission Number', 'Total Fee', 'Paid', 'Pending'],
    rowCount: data.length,
    queryTimeMs: Date.now() - t0,
    queryUsed: { tool: 'pending_fees_for_student', studentId },
  });
}

/**
 * @param {import('../context.js').ZaiContext} ctx
 * @param {Record<string, unknown>} slots
 */
export async function feesThisMonth(ctx, slots) {
  const t0 = Date.now();
  const { gte, lte } = currentMonthRange();
  const where = {
    ...tenantWhere(ctx),
    paymentDate: { gte, lte },
  };
  if (ctx.scopes?.unrestrictedStudents === false) {
    where.studentFee = {
      enrollment: { studentId: { in: ctx.scopes.studentIds || [] } },
    };
  }

  const rows = await prisma.feePayment.findMany({
    where,
    take: TAKE,
    orderBy: { paymentDate: 'desc' },
    select: {
      amountPaid: true,
      paymentDate: true,
      status: true,
      studentFee: {
        select: {
          enrollment: {
            select: {
              student: {
                select: { firstName: true, lastName: true, admissionNumber: true },
              },
            },
          },
        },
      },
    },
  });

  const data = rows.map((p) => {
    const st = p.studentFee?.enrollment?.student;
    return {
      student: st ? `${st.firstName} ${st.lastName}`.trim() : null,
      admissionNumber: st?.admissionNumber || null,
      amountPaid: Number(p.amountPaid),
      paymentDate: p.paymentDate,
      status: p.status,
    };
  });
  const total = data.reduce((s, r) => s + r.amountPaid, 0);

  return toolSuccess({
    summary:
      data.length === 0
        ? 'No fee payments this month in your scope.'
        : `${data.length} payment${data.length === 1 ? '' : 's'} this month totaling ₹${total.toLocaleString()}.`,
    data,
    columns: ['Student', 'Admission Number', 'Amount Paid', 'Payment Date', 'Status'],
    rowCount: data.length,
    queryTimeMs: Date.now() - t0,
    queryUsed: { tool: 'fees_this_month' },
  });
}

/**
 * @param {import('../context.js').ZaiContext} ctx
 * @param {Record<string, unknown>} slots
 */
export async function teachersForSection(ctx, slots) {
  const sectionId = slots.sectionId ? String(slots.sectionId) : null;
  const gradeId = slots.gradeId ? String(slots.gradeId) : null;
  if (!sectionId && !gradeId) {
    return toolFail('I need a class or section to list teachers. Try “teachers for Class 6” or “teachers for Class 6 Section A”.');
  }

  if (
    sectionId &&
    ctx.scopes?.unrestrictedSections === false &&
    !(ctx.scopes.sectionIds || []).includes(sectionId)
  ) {
    return toolFail("You don't have access to that section.");
  }

  const t0 = Date.now();
  const sectionFilter = sectionId
    ? { sectionId }
    : {
        section: {
          gradeId,
          ...(ctx.scopes?.unrestrictedSections === false
            ? { id: { in: ctx.scopes.sectionIds || [] } }
            : {}),
        },
      };

  const rows = await prisma.teacherAssignment.findMany({
    where: {
      ...tenantWhere(ctx),
      ...(ctx.academicYearId ? { academicYearId: ctx.academicYearId } : {}),
      sectionSubject: sectionFilter,
    },
    take: TAKE,
    select: {
      role: true,
      teacher: {
        select: { fullName: true, employeeCode: true, employeeType: true },
      },
      sectionSubject: {
        select: {
          subject: { select: { subjectName: true } },
          section: {
            select: {
              sectionName: true,
              grade: { select: { gradeName: true } },
            },
          },
        },
      },
    },
  });

  const data = rows.map((a) => ({
    teacher: a.teacher?.fullName || null,
    employeeCode: a.teacher?.employeeCode || null,
    role: a.role,
    subject: a.sectionSubject?.subject?.subjectName || null,
    section: a.sectionSubject?.section?.sectionName || null,
    grade: a.sectionSubject?.section?.grade?.gradeName || null,
  }));

  return toolSuccess({
    summary:
      data.length === 0
        ? 'No teacher assignments found for that class or section.'
        : `Found ${data.length} teacher assignment${data.length === 1 ? '' : 's'}${gradeId && !sectionId ? ' in that grade' : ' for the section'}.`,
    data,
    columns: ['Teacher', 'Employee Code', 'Role', 'Subject', 'Section', 'Grade'],
    rowCount: data.length,
    queryTimeMs: Date.now() - t0,
    queryUsed: { tool: 'teachers_for_section', sectionId, gradeId },
  });
}

function extractMarkTopics(breakup) {
  if (!breakup) return [];
  const raw = Array.isArray(breakup)
    ? breakup
    : Array.isArray(breakup.topics)
      ? breakup.topics
      : [];
  return raw
    .map((item, index) => {
      if (!item || typeof item !== 'object') return null;
      const title = String(item.title || item.topic || item.unitTitle || '').trim();
      const marksRaw = item.marks ?? item.marksObtained ?? item.obtained;
      const maxRaw = item.maxMarks ?? item.max;
      const marks = marksRaw == null || marksRaw === '' ? null : Number(marksRaw);
      const maxMarks = maxRaw == null || maxRaw === '' ? null : Number(maxRaw);
      return {
        topic: title || `Topic ${index + 1}`,
        unit: typeof item.unitTitle === 'string' && item.unitTitle.trim() ? item.unitTitle.trim() : null,
        marks: Number.isFinite(marks) ? marks : null,
        maxMarks: Number.isFinite(maxMarks) ? maxMarks : null,
      };
    })
    .filter(Boolean);
}

function formatTopicBreakdown(topics) {
  if (!topics.length) return null;
  return topics
    .map((t) => {
      if (t.marks != null && t.maxMarks != null) return `${t.topic} ${t.marks}/${t.maxMarks}`;
      if (t.marks != null) return `${t.topic} ${t.marks}`;
      return t.topic;
    })
    .join(' · ');
}

function examMarksMarkdown(studentName, rows) {
  if (!rows.length) {
    return markdownSummary(
      'No exam marks',
      `No exam marks found for ${studentName || 'that student'}.`,
      { empty: true, emoji: '📝' },
    );
  }

  const byExam = new Map();
  for (const row of rows) {
    const key = row.exam || 'Exam';
    if (!byExam.has(key)) byExam.set(key, []);
    byExam.get(key).push(row);
  }

  let body = `Found **${rows.length}** subject result${rows.length === 1 ? '' : 's'} for **${studentName || 'the student'}**. Topic-wise scores are listed under each subject when they were entered.\n`;
  for (const [exam, papers] of byExam) {
    body += `\n### ${exam}\n`;
    for (const paper of papers) {
      if (paper.isAbsent) {
        body += `\n**${paper.subject || 'Subject'}** — Absent\n`;
        continue;
      }
      const total =
        paper.marksObtained != null && paper.maxMarks != null
          ? `${paper.marksObtained}/${paper.maxMarks}`
          : paper.marksObtained ?? '—';
      const grade = paper.grade ? ` · ${paper.grade}` : '';
      body += `\n**${paper.subject || 'Subject'}** — ${total}${grade}\n`;
      if (paper.topics?.length) {
        for (const topic of paper.topics) {
          const score =
            topic.marks != null && topic.maxMarks != null
              ? `${topic.marks}/${topic.maxMarks}`
              : topic.marks ?? '—';
          body += `- ${topic.topic}: ${score}\n`;
        }
      }
    }
  }

  return markdownSummary(`Exam results for ${studentName || 'the student'}`, body, {
    emoji: '📝',
  });
}

export async function examMarksForStudent(ctx, slots) {
  const studentId = slots.studentId ? String(slots.studentId) : null;
  if (!studentId) {
    return toolFail('I need a student for exam marks. Name them or use an admission number.');
  }
  if (
    ctx.scopes?.unrestrictedStudents === false &&
    !(ctx.scopes.studentIds || []).includes(studentId)
  ) {
    return toolFail("You don't have access to that student's marks.");
  }

  const subjectFilter = String(slots.subjectName || slots.subject || '').trim().toLowerCase();

  const t0 = Date.now();
  const rows = await prisma.examMark.findMany({
    where: {
      ...tenantWhere(ctx),
      enrollment: { studentId },
    },
    take: TAKE,
    orderBy: { createdAt: 'desc' },
    select: {
      marksObtained: true,
      isAbsent: true,
      gradeLabel: true,
      remarks: true,
      breakup: true,
      examPaper: {
        select: {
          maxMarks: true,
          passMarks: true,
          sectionSubject: {
            select: { subject: { select: { subjectName: true } } },
          },
          schedule: {
            select: {
              name: true,
              exam: { select: { name: true, examType: true } },
            },
          },
        },
      },
      enrollment: {
        select: {
          student: {
            select: { firstName: true, lastName: true, admissionNumber: true },
          },
        },
      },
    },
  });

  const mapped = rows.map((m) => {
    const st = m.enrollment?.student;
    const topics = m.isAbsent ? [] : extractMarkTopics(m.breakup);
    return {
      student: st ? `${st.firstName} ${st.lastName}`.trim() : null,
      exam: m.examPaper?.schedule?.exam?.name || m.examPaper?.schedule?.name || null,
      subject: m.examPaper?.sectionSubject?.subject?.subjectName || null,
      marksObtained: m.isAbsent ? null : m.marksObtained,
      maxMarks: m.examPaper?.maxMarks ?? null,
      grade: m.gradeLabel,
      topicBreakdown: topics.length ? formatTopicBreakdown(topics) : null,
      isAbsent: m.isAbsent,
      admissionNumber: st?.admissionNumber || null,
      examType: m.examPaper?.schedule?.exam?.examType || null,
      passMarks: m.examPaper?.passMarks ?? null,
      remarks: m.remarks || null,
      topics,
    };
  });

  const data = subjectFilter
    ? mapped.filter((row) => String(row.subject || '').toLowerCase().includes(subjectFilter))
    : mapped;

  const studentName = data[0]?.student || mapped[0]?.student || null;

  return toolSuccess({
    summary: examMarksMarkdown(studentName, data),
    data,
    columns: [
      'Student',
      'Exam',
      'Subject',
      'Marks Obtained',
      'Max Marks',
      'Grade',
      'Topic Breakdown',
      'Absent',
    ],
    rowCount: data.length,
    queryTimeMs: Date.now() - t0,
    queryUsed: { tool: 'exam_marks_for_student', studentId, subjectName: subjectFilter || undefined },
  });
}

/**
 * Pending / submitted leave requests (recent).
 * @param {import('../context.js').ZaiContext} ctx
 */
export async function pendingLeaveRequests(ctx) {
  const t0 = Date.now();
  const where = {
    ...tenantWhere(ctx),
    status: { in: ['pending', 'partially_approved'] },
  };
  if (ctx.scopes?.unrestrictedStudents === false && (ctx.scopes.studentIds || []).length) {
    where.OR = [
      { studentId: { in: ctx.scopes.studentIds } },
      { employeeId: ctx.scopes.teacherId || '__none__' },
    ];
  }

  const rows = await prisma.leaveRequest.findMany({
    where,
    take: TAKE,
    orderBy: { createdAt: 'desc' },
    select: {
      status: true,
      startDate: true,
      endDate: true,
      reason: true,
      applicantType: true,
      calculatedDays: true,
      student: { select: { firstName: true, lastName: true, admissionNumber: true } },
      employee: { select: { fullName: true, employeeCode: true } },
    },
  });

  const data = rows.map((r) => ({
    applicant:
      r.applicantType === 'student' && r.student
        ? `${r.student.firstName} ${r.student.lastName}`.trim()
        : r.employee?.fullName || r.applicantType,
    code: r.student?.admissionNumber || r.employee?.employeeCode || null,
    status: r.status,
    startDate: r.startDate,
    endDate: r.endDate,
    days: r.calculatedDays,
    reason: r.reason ? String(r.reason).slice(0, 80) : null,
  }));

  return toolSuccess({
    summary:
      data.length === 0
        ? 'No pending leave requests in your scope.'
        : `Found ${data.length} leave request${data.length === 1 ? '' : 's'}.`,
    data,
    columns: ['Applicant', 'Code', 'Status', 'Start Date', 'End Date', 'Days', 'Reason'],
    rowCount: data.length,
    queryTimeMs: Date.now() - t0,
    queryUsed: { tool: 'pending_leave_requests' },
  });
}

/**
 * Active student transport assignments.
 * @param {import('../context.js').ZaiContext} ctx
 */
export async function transportAssignments(ctx) {
  const t0 = Date.now();
  const enrollmentWhere = { ...tenantWhere(ctx), status: 'active' };
  if (ctx.scopes?.unrestrictedStudents === false) {
    enrollmentWhere.studentId = { in: ctx.scopes.studentIds || [] };
  }

  const rows = await prisma.studentTransportAssignment.findMany({
    where: {
      ...tenantWhere(ctx),
      isActive: true,
      enrollment: enrollmentWhere,
    },
    take: TAKE,
    select: {
      enrollment: {
        select: {
          student: {
            select: { firstName: true, lastName: true, admissionNumber: true },
          },
        },
      },
      pickupPoint: { select: { name: true } },
      vehicle: { select: { registrationNumber: true, name: true } },
    },
  });

  const data = rows.map((r) => {
    const st = r.enrollment?.student;
    return {
      student: st ? `${st.firstName} ${st.lastName}`.trim() : null,
      admissionNumber: st?.admissionNumber || null,
      pickupPoint: r.pickupPoint?.name || null,
      vehicle: r.vehicle?.registrationNumber || r.vehicle?.name || null,
    };
  });

  return toolSuccess({
    summary:
      data.length === 0
        ? 'No active transport assignments in your scope.'
        : `Found ${data.length} active transport assignment${data.length === 1 ? '' : 's'}.`,
    data,
    columns: ['Student', 'Admission Number', 'Pickup Point', 'Vehicle'],
    rowCount: data.length,
    queryTimeMs: Date.now() - t0,
    queryUsed: { tool: 'transport_assignments' },
  });
}

// silence unused import if sectionWhere unused in some builds
void sectionWhere;
