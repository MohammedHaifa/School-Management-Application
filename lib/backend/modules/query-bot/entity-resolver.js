/**
 * Resolve people / sections / grades against live tenant data within RBAC scope.
 */

import { prisma } from '../../lib/prisma.js';
import { extractSlots } from './slot-extract.js';
import { ENTITY_STATUS } from './types.js';

const MAX_CANDIDATES = 25;

/**
 * @param {string} a
 * @param {string} b
 * @returns {number} 0..1 similarity (1 = equal)
 */
export function stringSimilarity(a, b) {
  const s1 = String(a || '').toLowerCase().trim();
  const s2 = String(b || '').toLowerCase().trim();
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;
  if (s1.includes(s2) || s2.includes(s1)) {
    return Math.min(s1.length, s2.length) / Math.max(s1.length, s2.length);
  }
  const dist = levenshtein(s1, s2);
  const maxLen = Math.max(s1.length, s2.length);
  return Math.max(0, 1 - dist / maxLen);
}

/**
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

/**
 * @param {import('./context.js').ZaiContext} context
 * @returns {object}
 */
function studentScopeWhere(context) {
  const where = {
    tenantId: context.tenantId,
    status: 'active',
    deletedAt: null,
  };
  if (context.scopes && context.scopes.unrestrictedStudents === false) {
    where.id = { in: context.scopes.studentIds || [] };
  }
  return where;
}

/**
 * @param {import('./context.js').ZaiContext} context
 * @returns {object}
 */
function sectionScopeWhere(context) {
  const where = { tenantId: context.tenantId };
  if (context.scopes && context.scopes.unrestrictedSections === false) {
    where.id = { in: context.scopes.sectionIds || [] };
  }
  return where;
}

/**
 * @param {object} student
 * @param {string|null} nameQuery
 * @returns {number}
 */
function scoreStudent(student, nameQuery) {
  if (!nameQuery) return 0.5;
  const full = `${student.firstName || ''} ${student.middleName || ''} ${student.lastName || ''}`
    .replace(/\s+/g, ' ')
    .trim();
  const first = student.firstName || '';
  const last = student.lastName || '';
  return Math.max(
    stringSimilarity(full, nameQuery),
    stringSimilarity(first, nameQuery),
    stringSimilarity(`${first} ${last}`.trim(), nameQuery),
    nameQuery.toLowerCase() === first.toLowerCase() ? 0.92 : 0
  );
}

/**
 * @param {object} student
 * @param {object} [enrollment]
 * @returns {import('./types.js').EntityMatch}
 */
function toStudentMatch(student, enrollment, score) {
  const name = [student.firstName, student.middleName, student.lastName]
    .filter(Boolean)
    .join(' ');
  const gradeName = enrollment?.grade?.gradeName || student.grade?.gradeName || '';
  const sectionName = enrollment?.section?.sectionName || student.section?.sectionName || '';
  const roll = enrollment?.rollNumber || null;
  const labelParts = [name];
  if (student.admissionNumber) labelParts.push(`Adm ${student.admissionNumber}`);
  if (gradeName || sectionName) {
    labelParts.push([gradeName, sectionName].filter(Boolean).join('-') || gradeName || sectionName);
  }
  if (roll) labelParts.push(`Roll ${roll}`);

  return {
    type: 'student',
    id: student.id,
    label: labelParts.join(' · '),
    score,
    meta: {
      firstName: student.firstName,
      lastName: student.lastName,
      admissionNumber: student.admissionNumber || null,
      rollNumber: roll,
      gradeName: gradeName || null,
      sectionName: sectionName || null,
      sectionId: enrollment?.sectionId || student.sectionId || null,
      gradeId: enrollment?.gradeId || student.gradeId || null,
      enrollmentId: enrollment?.id || null,
    },
  };
}

/**
 * Resolve students by admission / name within scope.
 *
 * @param {import('./context.js').ZaiContext} context
 * @param {{ name?: string|null, admissionNumber?: string|null, sectionId?: string|null, gradeId?: string|null }} query
 * @returns {Promise<{ status: string, matches: import('./types.js').EntityMatch[] }>}
 */
export async function resolveStudents(context, query = {}) {
  const where = studentScopeWhere(context);

  // Empty scope → no matches
  if (where.id && Array.isArray(where.id.in) && where.id.in.length === 0) {
    return { status: ENTITY_STATUS.NONE, matches: [] };
  }

  if (query.sectionId) where.sectionId = query.sectionId;
  if (query.gradeId) where.gradeId = query.gradeId;

  if (query.admissionNumber) {
    const adm = String(query.admissionNumber).replace(/\s+/g, '');
    where.OR = [
      { admissionNumber: { equals: adm, mode: 'insensitive' } },
      { admissionNumber: { equals: query.admissionNumber, mode: 'insensitive' } },
      { admissionNumber: { contains: adm.replace(/^ADM-?/i, ''), mode: 'insensitive' } },
    ];
  } else if (query.name) {
    const parts = String(query.name).trim().split(/\s+/);
    const first = parts[0];
    const rest = parts.slice(1).join(' ');
    where.OR = [
      { firstName: { contains: first, mode: 'insensitive' } },
      { lastName: { contains: first, mode: 'insensitive' } },
      ...(rest
        ? [
            {
              AND: [
                { firstName: { contains: first, mode: 'insensitive' } },
                { lastName: { contains: rest, mode: 'insensitive' } },
              ],
            },
          ]
        : []),
    ];
  } else {
    return { status: ENTITY_STATUS.NONE, matches: [] };
  }

  const rows = await prisma.student.findMany({
    where,
    take: MAX_CANDIDATES,
    select: {
      id: true,
      firstName: true,
      middleName: true,
      lastName: true,
      admissionNumber: true,
      sectionId: true,
      gradeId: true,
      grade: { select: { gradeName: true } },
      section: { select: { sectionName: true } },
      enrollments: {
        where: {
          status: 'active',
          ...(context.academicYearId ? { academicYearId: context.academicYearId } : {}),
        },
        take: 1,
        orderBy: { joinedAt: 'desc' },
        select: {
          id: true,
          rollNumber: true,
          sectionId: true,
          gradeId: true,
          grade: { select: { gradeName: true } },
          section: { select: { sectionName: true } },
        },
      },
    },
  });

  let matches = rows.map((s) => {
    const enr = s.enrollments?.[0] || null;
    const score = query.admissionNumber
      ? 1
      : scoreStudent(s, query.name);
    return toStudentMatch(s, enr, score);
  });

  // Rank and drop weak fuzzy matches when searching by name
  if (query.name && !query.admissionNumber) {
    matches = matches
      .filter((m) => (m.score ?? 0) >= 0.55)
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  }

  if (matches.length === 0) return { status: ENTITY_STATUS.NONE, matches: [] };
  if (matches.length === 1) return { status: ENTITY_STATUS.RESOLVED, matches };
  // If top score clearly unique (exact full name)
  if (
    matches.length > 1 &&
    (matches[0].score ?? 0) >= 0.98 &&
    (matches[0].score ?? 0) - (matches[1].score ?? 0) >= 0.15
  ) {
    return { status: ENTITY_STATUS.RESOLVED, matches: [matches[0]] };
  }
  return { status: ENTITY_STATUS.AMBIGUOUS, matches };
}

/**
 * @param {import('./context.js').ZaiContext} context
 * @param {string} sectionLabel
 * @param {{ gradeId?: string|null }} [opts]
 */
export async function resolveSections(context, sectionLabel, opts = {}) {
  if (!sectionLabel) return { status: ENTITY_STATUS.NONE, matches: [] };

  const where = sectionScopeWhere(context);
  if (where.id && Array.isArray(where.id.in) && where.id.in.length === 0) {
    return { status: ENTITY_STATUS.NONE, matches: [] };
  }
  if (opts.gradeId) where.gradeId = opts.gradeId;

  const rows = await prisma.section.findMany({
    where,
    take: 100,
    select: {
      id: true,
      sectionName: true,
      gradeId: true,
      grade: { select: { gradeName: true } },
    },
  });

  const label = String(sectionLabel).trim();
  const scored = rows
    .map((s) => {
      const score = Math.max(
        stringSimilarity(s.sectionName, label),
        s.sectionName?.toUpperCase() === label.toUpperCase() ? 1 : 0
      );
      return {
        type: 'section',
        id: s.id,
        label: `Section ${s.sectionName}${s.grade?.gradeName ? ` (Grade ${s.grade.gradeName})` : ''}`,
        score,
        meta: {
          sectionName: s.sectionName,
          gradeId: s.gradeId,
          gradeName: s.grade?.gradeName || null,
        },
      };
    })
    .filter((m) => (m.score ?? 0) >= 0.6)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  if (!scored.length) return { status: ENTITY_STATUS.NONE, matches: [] };
  if (scored.length === 1 || (scored[0].score >= 0.95 && scored[0].score - (scored[1]?.score ?? 0) >= 0.1)) {
    return { status: ENTITY_STATUS.RESOLVED, matches: [scored[0]] };
  }
  return { status: ENTITY_STATUS.AMBIGUOUS, matches: scored.slice(0, MAX_CANDIDATES) };
}

/**
 * @param {import('./context.js').ZaiContext} context
 * @param {string} gradeLabel
 */
export async function resolveGrades(context, gradeLabel) {
  if (!gradeLabel) return { status: ENTITY_STATUS.NONE, matches: [] };

  const rows = await prisma.grade.findMany({
    where: { tenantId: context.tenantId },
    take: 50,
    select: { id: true, gradeName: true },
  });

  const label = String(gradeLabel).trim();
  const scored = rows
    .map((g) => {
      const score = Math.max(
        stringSimilarity(g.gradeName, label),
        String(g.gradeName).replace(/\D/g, '') === label.replace(/\D/g, '') ? 0.95 : 0
      );
      return {
        type: 'grade',
        id: g.id,
        label: `Grade ${g.gradeName}`,
        score,
        meta: { gradeName: g.gradeName },
      };
    })
    .filter((m) => (m.score ?? 0) >= 0.6)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  if (!scored.length) return { status: ENTITY_STATUS.NONE, matches: [] };
  if (scored.length === 1 || scored[0].score >= 0.95) {
    return { status: ENTITY_STATUS.RESOLVED, matches: [scored[0]] };
  }
  return { status: ENTITY_STATUS.AMBIGUOUS, matches: scored.slice(0, MAX_CANDIDATES) };
}

/**
 * @param {import('./context.js').ZaiContext} context
 * @param {{ name?: string|null, employeeCode?: string|null }} query
 */
export async function resolveTeachers(context, query = {}) {
  if (!query.name && !query.employeeCode) {
    return { status: ENTITY_STATUS.NONE, matches: [] };
  }

  const where = {
    tenantId: context.tenantId,
    status: 'active',
    deletedAt: null,
  };

  if (query.employeeCode) {
    where.employeeCode = { equals: query.employeeCode, mode: 'insensitive' };
  } else if (query.name) {
    where.fullName = { contains: query.name, mode: 'insensitive' };
  }

  const rows = await prisma.teacher.findMany({
    where,
    take: MAX_CANDIDATES,
    select: {
      id: true,
      fullName: true,
      employeeCode: true,
      employeeType: true,
    },
  });

  const matches = rows
    .map((t) => ({
      type: 'teacher',
      id: t.id,
      label: `${t.fullName}${t.employeeCode ? ` · ${t.employeeCode}` : ''}`,
      score: query.employeeCode ? 1 : stringSimilarity(t.fullName, query.name),
      meta: {
        fullName: t.fullName,
        employeeCode: t.employeeCode,
        employeeType: t.employeeType,
      },
    }))
    .filter((m) => (m.score ?? 0) >= 0.55)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  if (!matches.length) return { status: ENTITY_STATUS.NONE, matches: [] };
  if (matches.length === 1) return { status: ENTITY_STATUS.RESOLVED, matches };
  if (
    matches.length > 1 &&
    (matches[0].score ?? 0) >= 0.98 &&
    (matches[0].score ?? 0) - (matches[1].score ?? 0) >= 0.15
  ) {
    return { status: ENTITY_STATUS.RESOLVED, matches: [matches[0]] };
  }
  return { status: ENTITY_STATUS.AMBIGUOUS, matches };
}

/**
 * Full entity resolution for a user question (or continued pending turn).
 *
 * @param {import('./context.js').ZaiContext} context
 * @param {string} question
 * @param {object} [prefilled] - already resolved entities from prior turn
 * @returns {Promise<{
 *   status: 'resolved'|'ambiguous'|'none'|'passthrough',
 *   slots: object,
 *   resolved: Record<string, import('./types.js').EntityMatch>,
 *   ambiguous: { type: string, matches: import('./types.js').EntityMatch[] }|null,
 *   questionToUser: string|null,
 * }>}
 */
export async function resolveEntitiesFromQuestion(context, question, prefilled = {}) {
  const slots = extractSlots(question);
  /** @type {Record<string, import('./types.js').EntityMatch>} */
  const resolved = { ...prefilled };

  // Grade
  if (!resolved.grade && slots.gradeLabel) {
    const g = await resolveGrades(context, slots.gradeLabel);
    if (g.status === ENTITY_STATUS.RESOLVED) resolved.grade = g.matches[0];
    else if (g.status === ENTITY_STATUS.AMBIGUOUS) {
      return {
        status: ENTITY_STATUS.AMBIGUOUS,
        slots,
        resolved,
        ambiguous: { type: 'grade', matches: g.matches },
        questionToUser: null,
      };
    }
  }

  // Section (optionally within grade)
  if (!resolved.section && slots.sectionLabel) {
    const s = await resolveSections(context, slots.sectionLabel, {
      gradeId: resolved.grade?.id || null,
    });
    if (s.status === ENTITY_STATUS.RESOLVED) resolved.section = s.matches[0];
    else if (s.status === ENTITY_STATUS.AMBIGUOUS) {
      return {
        status: ENTITY_STATUS.AMBIGUOUS,
        slots,
        resolved,
        ambiguous: { type: 'section', matches: s.matches },
        questionToUser: null,
      };
    }
  }

  // Student by admission or name — never for list/aggregate intents (e.g. "list students in section A")
  const wantsPerson =
    !slots.listIntent &&
    (slots.personIntent || slots.admissionNumber || slots.rollNumber) &&
    (slots.personName || slots.admissionNumber || slots.rollNumber);

  if (!resolved.student && wantsPerson) {
    // Prefer student resolution when admission / person name present
    // Teachers only when question clearly about staff and no student-ish terms
    const lower = question.toLowerCase();
    const teacherish =
      /\b(teacher|staff|employee|principal|driver)\b/i.test(lower) &&
      !/\b(student|attendance|fee|mark|exam|roll)\b/i.test(lower);

    if (teacherish && !slots.admissionNumber) {
      const t = await resolveTeachers(context, {
        name: slots.personName,
        employeeCode: slots.employeeCode,
      });
      if (t.status === ENTITY_STATUS.RESOLVED) resolved.teacher = t.matches[0];
      else if (t.status === ENTITY_STATUS.AMBIGUOUS) {
        return {
          status: ENTITY_STATUS.AMBIGUOUS,
          slots,
          resolved,
          ambiguous: { type: 'teacher', matches: t.matches },
          questionToUser: null,
        };
      } else if (t.status === ENTITY_STATUS.NONE) {
        return {
          status: ENTITY_STATUS.NONE,
          slots,
          resolved,
          ambiguous: null,
          questionToUser: `## 🔍 No staff match\n\nI couldn't find a staff member matching **${slots.personName || slots.employeeCode}** that you can access.`,
        };
      }
    } else {
      const st = await resolveStudents(context, {
        name: slots.admissionNumber ? null : slots.personName,
        admissionNumber: slots.admissionNumber,
        sectionId: resolved.section?.id || null,
        gradeId: resolved.grade?.id || null,
      });

      if (st.status === ENTITY_STATUS.RESOLVED) {
        resolved.student = st.matches[0];
      } else if (st.status === ENTITY_STATUS.AMBIGUOUS) {
        return {
          status: ENTITY_STATUS.AMBIGUOUS,
          slots,
          resolved,
          ambiguous: { type: 'student', matches: st.matches },
          questionToUser: null,
        };
      } else if (st.status === ENTITY_STATUS.NONE && (slots.personName || slots.admissionNumber)) {
        // Retry without section filter if section narrowed to zero
        if (resolved.section) {
          const retry = await resolveStudents(context, {
            name: slots.admissionNumber ? null : slots.personName,
            admissionNumber: slots.admissionNumber,
          });
          if (retry.status === ENTITY_STATUS.RESOLVED) {
            resolved.student = retry.matches[0];
          } else if (retry.status === ENTITY_STATUS.AMBIGUOUS) {
            return {
              status: ENTITY_STATUS.AMBIGUOUS,
              slots,
              resolved,
              ambiguous: { type: 'student', matches: retry.matches },
              questionToUser: null,
            };
          } else {
            return {
              status: ENTITY_STATUS.NONE,
              slots,
              resolved,
              ambiguous: null,
              questionToUser: `## 🔍 No student match\n\nI couldn't find a student matching **${slots.admissionNumber || slots.personName}** that you can access.\n\n### Tips\n- Check the spelling or try an admission number\n- Or ask to list students in a section instead`,
            };
          }
        } else {
          return {
            status: ENTITY_STATUS.NONE,
            slots,
            resolved,
            ambiguous: null,
            questionToUser: `## 🔍 No student match\n\nI couldn't find a student matching **${slots.admissionNumber || slots.personName}** that you can access.\n\n### Tips\n- Check the spelling or try an admission number\n- Or ask to list students in a section instead`,
          };
        }
      }
    }
  }

  // No entity slots → passthrough (list-style questions)
  if (!slots.personName && !slots.admissionNumber && !slots.sectionLabel && !slots.gradeLabel && !slots.employeeCode) {
    return {
      status: 'passthrough',
      slots,
      resolved,
      ambiguous: null,
      questionToUser: null,
    };
  }

  return {
    status: ENTITY_STATUS.RESOLVED,
    slots,
    resolved,
    ambiguous: null,
    questionToUser: null,
  };
}

/**
 * Build a short hint block for the free-form LLM so it uses IDs.
 * @param {Record<string, import('./types.js').EntityMatch>} resolved
 * @returns {string}
 */
export function buildResolvedEntityHint(resolved) {
  if (!resolved || !Object.keys(resolved).length) return '';
  const lines = ['[Resolved entities — use these exact IDs in Prisma where filters; do not invent names]'];
  for (const [key, match] of Object.entries(resolved)) {
    if (!match?.id) continue;
    lines.push(
      `- ${key}: id="${match.id}" label="${match.label}"` +
        (match.meta ? ` meta=${JSON.stringify(match.meta)}` : '')
    );
  }
  return lines.join('\n');
}
