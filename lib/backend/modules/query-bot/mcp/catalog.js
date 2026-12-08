/**
 * MCP tool catalog — closed school lookups. No Prisma/SQL in descriptions.
 * Execute wraps existing implementations; tenant + scope stay in those queries.
 */

import * as impl from '../tools/implementations.js';
import { withResolvedIds } from './resolve-args.js';

async function run(implFn, ctx, args) {
  const { args: resolved, ambiguous } = await withResolvedIds(ctx, args);
  if (ambiguous?.matches?.length) {
    return {
      ok: false,
      askUser: true,
      ambiguous,
      summary: `I found ${ambiguous.matches.length} matching students. Which one did you mean?`,
      data: ambiguous.matches.map((m, i) => ({
        option: i + 1,
        name: m.label,
        id: m.id,
        admissionNumber: m.meta?.admissionNumber || null,
        rollNumber: m.meta?.rollNumber || null,
        grade: m.meta?.gradeName || null,
        section: m.meta?.sectionName || null,
      })),
      columns: ['Option', 'Name', 'Admission', 'Roll', 'Grade', 'Section'],
      rowCount: ambiguous.matches.length,
      error: null,
    };
  }
  return implFn(ctx, resolved);
}

/**
 * @typedef {Object} McpToolSpec
 * @property {string} name
 * @property {string} description
 * @property {object} inputSchema
 * @property {string[]} requiredPermissions
 * @property {(ctx: import('../context.js').ZaiContext, args: Record<string, unknown>) => Promise<object>} execute
 */

/** @type {McpToolSpec[]} */
export const MCP_TOOLS = [
  {
    name: 'students_in_section',
    description:
      'List students in a section or a whole grade. If you only have a grade/class id, pass gradeId — never put a grade id in sectionId.',
    requiredPermissions: ['students:read'],
    inputSchema: {
      type: 'object',
      properties: {
        sectionId: { type: 'string', description: 'Section UUID only (not a grade/class id)' },
        sectionName: { type: 'string', description: 'Section letter or name, e.g. A' },
        gradeId: { type: 'string', description: 'Grade/class UUID when asking about the whole class' },
        gradeName: { type: 'string', description: 'Grade or class name, e.g. Class 6 or 6' },
      },
    },
    execute: (ctx, args) => run(impl.studentsInSection, ctx, args),
  },
  {
    name: 'student_by_admission',
    description: 'Look up one student by admission number or resolved student id.',
    requiredPermissions: ['students:read'],
    inputSchema: {
      type: 'object',
      properties: {
        studentId: { type: 'string' },
        admissionNumber: { type: 'string', description: 'e.g. ADM-1024' },
        studentName: { type: 'string', description: 'Student display name if id is unknown' },
      },
    },
    execute: (ctx, args) => run(impl.studentByAdmission, ctx, args),
  },
  {
    name: 'count_students_by_grade',
    description: 'Count students grouped by grade or for one grade.',
    requiredPermissions: ['students:read'],
    inputSchema: {
      type: 'object',
      properties: {
        gradeId: { type: 'string' },
        gradeName: { type: 'string' },
      },
    },
    execute: (ctx, args) => run(impl.countStudentsByGrade, ctx, args),
  },
  {
    name: 'attendance_today_count',
    description: 'How many students are marked present today (optional section filter).',
    requiredPermissions: ['attendance:read'],
    inputSchema: {
      type: 'object',
      properties: {
        sectionId: { type: 'string' },
        sectionName: { type: 'string' },
      },
    },
    execute: (ctx, args) => run(impl.attendanceTodayCount, ctx, args),
  },
  {
    name: 'student_attendance_summary',
    description: 'Attendance summary for one student.',
    requiredPermissions: ['attendance:read'],
    inputSchema: {
      type: 'object',
      properties: {
        studentId: { type: 'string' },
        admissionNumber: { type: 'string' },
        studentName: { type: 'string' },
      },
    },
    execute: (ctx, args) => run(impl.studentAttendanceSummary, ctx, args),
  },
  {
    name: 'section_attendance_on_date',
    description: 'Attendance marks for a section on a date (defaults to today).',
    requiredPermissions: ['attendance:read'],
    inputSchema: {
      type: 'object',
      properties: {
        sectionId: { type: 'string' },
        sectionName: { type: 'string' },
        date: { type: 'string', description: 'ISO date YYYY-MM-DD' },
      },
    },
    execute: (ctx, args) => run(impl.sectionAttendanceOnDate, ctx, args),
  },
  {
    name: 'fee_payments_above_amount',
    description: 'Fee payments at or above a rupee amount.',
    requiredPermissions: ['fee-payments:read', 'student-fees:read'],
    inputSchema: {
      type: 'object',
      properties: {
        amount: { type: 'number', description: 'Minimum payment amount' },
      },
    },
    execute: (ctx, args) => run((c, a) => impl.feePaymentsAboveAmount(c, a, ''), ctx, args),
  },
  {
    name: 'pending_fees_for_student',
    description: 'Pending fee balance for one student.',
    requiredPermissions: ['student-fees:read'],
    inputSchema: {
      type: 'object',
      properties: {
        studentId: { type: 'string' },
        admissionNumber: { type: 'string' },
        studentName: { type: 'string' },
      },
    },
    execute: (ctx, args) => run(impl.pendingFeesForStudent, ctx, args),
  },
  {
    name: 'fees_this_month',
    description: 'Fee payments collected this calendar month.',
    requiredPermissions: ['fee-payments:read', 'student-fees:read'],
    inputSchema: {
      type: 'object',
      properties: {},
    },
    execute: (ctx, args) => run(impl.feesThisMonth, ctx, args),
  },
  {
    name: 'teachers_for_section',
    description:
      'Teachers assigned to a section or a whole grade. Pass gradeId for Class 6 / Grade 6; sectionId only for a real section UUID.',
    requiredPermissions: ['teachers:read'],
    inputSchema: {
      type: 'object',
      properties: {
        sectionId: { type: 'string', description: 'Section UUID only (not a grade/class id)' },
        sectionName: { type: 'string' },
        gradeId: { type: 'string' },
        gradeName: { type: 'string' },
      },
    },
    execute: (ctx, args) => run(impl.teachersForSection, ctx, args),
  },
  {
    name: 'exam_marks_for_student',
    description:
      'Exam marks for one student, including each subject total and topic-wise / chapter-wise mark shares when they were recorded on the paper. Use this for results, marks, topic breakdown, or subject breakup questions.',
    requiredPermissions: ['marks:read'],
    inputSchema: {
      type: 'object',
      properties: {
        studentId: { type: 'string' },
        admissionNumber: { type: 'string' },
        studentName: { type: 'string' },
        subjectName: {
          type: 'string',
          description: 'Optional subject filter such as English or Maths.',
        },
      },
    },
    execute: (ctx, args) => run(impl.examMarksForStudent, ctx, args),
  },
  {
    name: 'pending_leave_requests',
    description: 'Leave requests waiting for action.',
    requiredPermissions: ['leave:read'],
    inputSchema: {
      type: 'object',
      properties: {},
    },
    execute: (ctx) => impl.pendingLeaveRequests(ctx),
  },
  {
    name: 'transport_assignments',
    description: 'Active student transport or bus assignments.',
    requiredPermissions: ['transport:read'],
    inputSchema: {
      type: 'object',
      properties: {},
    },
    execute: (ctx) => impl.transportAssignments(ctx),
  },
];

export function getMcpTool(name) {
  return MCP_TOOLS.find((t) => t.name === name) || null;
}
