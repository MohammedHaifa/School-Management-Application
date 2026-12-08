/**
 * ZAI tool registry — fixed, permission-checked school queries.
 */

import { hasAnyPermission, hasPermission } from '../../../rbac/engine.js';
import * as impl from './implementations.js';
import { extractAmount } from './helpers.js';

/**
 * @typedef {Object} ToolSpec
 * @property {string} id
 * @property {string} description
 * @property {string[]} examplePhrases
 * @property {string[]} requiredPermissions - any-of
 * @property {string[]} requiredSlots - slots that must be present to execute
 * @property {string[]} optionalSlots
 * @property {RegExp[]} [patterns] - strong match patterns
 * @property {string[]} [keywords] - soft keyword boosts
 * @property {(ctx: import('../context.js').ZaiContext, slots: Record<string, unknown>, question: string) => Promise<object>} execute
 */

/** @type {ToolSpec[]} */
export const TOOL_CATALOG = [
  {
    id: 'students_in_section',
    description: 'List students in a grade/section',
    examplePhrases: [
      'students in section A',
      'list students in section B',
      'show students of class 10 section A',
      'who is in section C',
    ],
    requiredPermissions: ['students:read'],
    requiredSlots: [],
    optionalSlots: ['sectionId', 'gradeId'],
    patterns: [
      /\bstudents?\b.*\bsec(?:tion|ion)?\b/i,
      /\bsec(?:tion|ion)?\b.*\bstudents?\b/i,
      /\bwho\s+is\s+in\s+sec/i,
      /\bstudents?\s+present\b.*\bsec(?:tion|ion)?\b/i,
      /\bpresent\s+in\s+(the\s+)?sec(?:tion|ion)?\b/i,
      /\blist\b.*\bstudents?\b/i,
    ],
    keywords: ['students', 'section', 'list', 'class', 'present'],
    execute: (ctx, slots) => impl.studentsInSection(ctx, slots),
  },
  {
    id: 'student_by_admission',
    description: 'Look up one student by admission number or resolved name',
    examplePhrases: [
      'student ADM-1024',
      'details of student ADM-1180',
      'show student Rahul',
      'find student by admission',
    ],
    requiredPermissions: ['students:read'],
    requiredSlots: [], // studentId OR admissionNumber checked in match/execute
    optionalSlots: ['studentId', 'admissionNumber'],
    patterns: [
      /\bADM[- ]?[A-Za-z0-9]+/i,
      /\bstudent\s+(details|profile|info)\b/i,
      /\b(find|show|get)\s+student\b/i,
    ],
    keywords: ['student', 'admission', 'details', 'profile'],
    execute: (ctx, slots) => impl.studentByAdmission(ctx, slots),
  },
  {
    id: 'count_students_by_grade',
    description: 'Count students grouped by grade',
    examplePhrases: [
      'how many students in each grade',
      'count students by grade',
      'student count per class',
      'total students by grade',
    ],
    requiredPermissions: ['students:read'],
    requiredSlots: [],
    optionalSlots: ['gradeId'],
    patterns: [
      /\b(count|how many)\b.*\bstudents?\b.*\b(grade|class)\b/i,
      /\bstudents?\b.*\b(per|by|each)\s+(grade|class)\b/i,
      /\btotal\s+students?\b/i,
    ],
    keywords: ['count', 'how many', 'students', 'grade', 'total'],
    execute: (ctx, slots) => impl.countStudentsByGrade(ctx, slots),
  },
  {
    id: 'attendance_today_count',
    description: 'Count present students today (school or section)',
    examplePhrases: [
      'how many students present today',
      'attendance today',
      'count present today',
      'today attendance summary',
    ],
    requiredPermissions: ['attendance:read'],
    requiredSlots: [],
    optionalSlots: ['sectionId'],
    patterns: [
      /\b(attendance|present)\b.*\btoday\b/i,
      /\btoday\b.*\b(attendance|present)\b/i,
      /\bhow many\b.*\bpresent\b/i,
    ],
    keywords: ['attendance', 'present', 'today', 'count'],
    execute: (ctx, slots) => impl.attendanceTodayCount(ctx, slots),
  },
  {
    id: 'student_attendance_summary',
    description: 'Attendance percentage / summary for one student this month',
    examplePhrases: [
      'rahul attendance this month',
      'attendance percentage for student',
      'student attendance summary',
      'attendance of ADM-1024',
    ],
    requiredPermissions: ['attendance:read'],
    requiredSlots: ['studentId'],
    optionalSlots: [],
    patterns: [
      /\battendance\b.*\b(percent|percentage|summary|month)\b/i,
      /\b(percent|percentage)\b.*\battendance\b/i,
      /\battendance\b.*\b(of|for)\b/i,
    ],
    keywords: ['attendance', 'percentage', 'summary', 'month', 'student'],
    execute: (ctx, slots) => impl.studentAttendanceSummary(ctx, slots),
  },
  {
    id: 'section_attendance_on_date',
    description: 'Attendance marks for a section today',
    examplePhrases: [
      'attendance for section A today',
      'section B attendance today',
      'mark list section A attendance',
    ],
    requiredPermissions: ['attendance:read'],
    requiredSlots: ['sectionId'],
    optionalSlots: [],
    patterns: [
      /\battendance\b.*\bsec(?:tion|ion)?\b/i,
      /\bsec(?:tion|ion)?\b.*\battendance\b/i,
    ],
    keywords: ['attendance', 'section', 'today'],
    execute: (ctx, slots) => impl.sectionAttendanceOnDate(ctx, slots),
  },
  {
    id: 'fee_payments_above_amount',
    description: 'Fee payments above an amount this month',
    examplePhrases: [
      'fee payments above 5000',
      'payments greater than 10000 this month',
      'list fee payments over 5000',
    ],
    requiredPermissions: ['fee-payments:read', 'student-fees:read'],
    requiredSlots: [],
    optionalSlots: ['amount'],
    patterns: [
      /\bfee\s+payments?\b.*\b(above|over|greater|more than)\b/i,
      /\bpayments?\b.*\b(above|over)\b.*\d{3,}/i,
    ],
    keywords: ['fee', 'payment', 'above', 'over', '5000'],
    execute: (ctx, slots, question) => impl.feePaymentsAboveAmount(ctx, slots, question),
  },
  {
    id: 'pending_fees_for_student',
    description: 'Pending fee balance for a student',
    examplePhrases: [
      'pending fees for rahul',
      'fee due for student',
      'outstanding fees ADM-1024',
      'how much fee pending',
    ],
    requiredPermissions: ['student-fees:read'],
    requiredSlots: ['studentId'],
    optionalSlots: [],
    patterns: [
      /\b(pending|due|outstanding)\b.*\bfee/i,
      /\bfee\b.*\b(pending|due|outstanding)\b/i,
    ],
    keywords: ['pending', 'due', 'fee', 'outstanding'],
    execute: (ctx, slots) => impl.pendingFeesForStudent(ctx, slots),
  },
  {
    id: 'fees_this_month',
    description: 'All fee payments collected this month',
    examplePhrases: [
      'fee payments this month',
      'fees collected this month',
      'list fee payments for this month',
    ],
    requiredPermissions: ['fee-payments:read', 'student-fees:read'],
    requiredSlots: [],
    optionalSlots: [],
    patterns: [
      /\bfee\b.*\b(this month|current month)\b/i,
      /\b(this month|current month)\b.*\bfee/i,
      /\bfees?\s+collected\b/i,
    ],
    keywords: ['fee', 'payment', 'this month', 'collected'],
    execute: (ctx, slots) => impl.feesThisMonth(ctx, slots),
  },
  {
    id: 'teachers_for_section',
    description: 'Teachers assigned to a section',
    examplePhrases: [
      'teachers for section A',
      'who teaches section B',
      'staff assigned to class 10 A',
      'teachers of section C',
    ],
    requiredPermissions: ['teacher-assignments:read', 'teachers:read'],
    requiredSlots: [],
    optionalSlots: ['sectionId', 'gradeId'],
    patterns: [
      /\bteachers?\b.*\bsec(?:tion|ion)?\b/i,
      /\bsec(?:tion|ion)?\b.*\bteachers?\b/i,
      /\bwho\s+teaches\b/i,
    ],
    keywords: ['teachers', 'section', 'assigned', 'teaches'],
    execute: (ctx, slots) => impl.teachersForSection(ctx, slots),
  },
  {
    id: 'exam_marks_for_student',
    description: 'Exam marks for a student, including topic-wise subject breakup',
    examplePhrases: [
      'exam marks for rahul',
      'marks of student ADM-1024',
      'show exam results for student',
      'student marks',
      'topic wise marks for rahul',
      'chapter wise results',
      'subject breakup for exam',
    ],
    requiredPermissions: ['marks:read'],
    requiredSlots: ['studentId'],
    optionalSlots: ['subjectName'],
    patterns: [
      /\b(exam\s+)?marks?\b.*\b(for|of)\b/i,
      /\b(marks?|results?)\b.*\bstudent\b/i,
      /\bexam\s+results?\b/i,
      /\b(topic|chapter)[-\s]?wise\b.*\b(marks?|results?|breakup)\b/i,
      /\b(marks?|results?)\b.*\b(topic|chapter|breakup)\b/i,
      /\bsubject\s+breakup\b/i,
    ],
    keywords: ['marks', 'exam', 'results', 'student', 'topic', 'topics', 'chapter', 'breakup'],
    execute: (ctx, slots) => impl.examMarksForStudent(ctx, slots),
  },
  {
    id: 'pending_leave_requests',
    description: 'List pending or submitted leave requests',
    examplePhrases: [
      'pending leave requests',
      'show leave applications pending',
      'list leaves awaiting approval',
    ],
    requiredPermissions: ['leave:read'],
    requiredSlots: [],
    optionalSlots: [],
    patterns: [
      /\b(pending|awaiting)\b.*\bleave/i,
      /\bleave\b.*\b(pending|requests?|applications?)\b/i,
    ],
    keywords: ['leave', 'pending', 'approval', 'request'],
    execute: (ctx) => impl.pendingLeaveRequests(ctx),
  },
  {
    id: 'transport_assignments',
    description: 'Active student transport / bus assignments',
    examplePhrases: [
      'students on transport',
      'list transport assignments',
      'who is on the bus',
      'pickup point assignments',
    ],
    requiredPermissions: ['transport:read'],
    requiredSlots: [],
    optionalSlots: [],
    patterns: [
      /\btransport\b.*\bassignments?\b/i,
      /\blist\b.*\btransport\b/i,
      /\b(bus|pickup)\b.*\bassignments?\b/i,
      /\bstudents?\s+on\s+(transport|bus)\b/i,
    ],
    keywords: ['transport', 'bus', 'pickup', 'vehicle'],
    execute: (ctx) => impl.transportAssignments(ctx),
  },
];

/**
 * @param {string[]|Set<string>|undefined} permissions
 * @returns {Set<string>}
 */
function asSet(permissions) {
  if (!permissions) return new Set();
  if (permissions instanceof Set) return permissions;
  return new Set(permissions);
}

/**
 * Tools the user is allowed to run (permission filter).
 * @param {import('../context.js').ZaiContext} context
 * @returns {ToolSpec[]}
 */
export function getAllowedTools(context) {
  const perms = asSet(context?.permissions);
  if (hasPermission(perms, 'admin:super')) return [...TOOL_CATALOG];

  return TOOL_CATALOG.filter((tool) =>
    hasAnyPermission(perms, tool.requiredPermissions || [])
  );
}

/**
 * @param {string} id
 * @returns {ToolSpec|null}
 */
export function getToolById(id) {
  return TOOL_CATALOG.find((t) => t.id === id) || null;
}

/**
 * Build slots from resolved entities + extracted question slots.
 * @param {object} opts
 * @param {string} opts.question
 * @param {Record<string, import('../types.js').EntityMatch>} [opts.resolved]
 * @param {object} [opts.extractedSlots]
 */
export function buildToolSlots({ question, resolved = {}, extractedSlots = {} }) {
  const amount = extractAmount(question);
  return {
    studentId: resolved.student?.id || null,
    sectionId: resolved.section?.id || null,
    gradeId: resolved.grade?.id || null,
    teacherId: resolved.teacher?.id || null,
    admissionNumber:
      extractedSlots.admissionNumber ||
      resolved.student?.meta?.admissionNumber ||
      null,
    sectionLabel: extractedSlots.sectionLabel || resolved.section?.meta?.sectionName || null,
    gradeLabel: extractedSlots.gradeLabel || resolved.grade?.meta?.gradeName || null,
    personName: extractedSlots.personName || null,
    amount,
  };
}

/**
 * Whether tool required slots are satisfied (with soft rules).
 * @param {ToolSpec} tool
 * @param {Record<string, unknown>} slots
 */
export function hasRequiredSlots(tool, slots) {
  if (tool.id === 'student_by_admission') {
    return !!(slots.studentId || slots.admissionNumber);
  }
  if (tool.id === 'students_in_section' || tool.id === 'teachers_for_section') {
    return !!(slots.sectionId || slots.gradeId);
  }
  for (const key of tool.requiredSlots || []) {
    if (slots[key] == null || slots[key] === '') return false;
  }
  return true;
}

export { extractAmount };
