/**
 * Resolve name fields to ids in code. Model must not invent ids.
 */

import { prisma } from '../../../lib/prisma.js';
import { resolveStudents } from '../entity-resolver.js';
import { ENTITY_STATUS } from '../types.js';

/**
 * @returns {Promise<{ args: Record<string, unknown>, ambiguous: { type: string, matches: object[] } | null }>}
 */
export async function withResolvedIds(ctx, args = {}) {
  const next = { ...args };
  let ambiguous = null;

  if (!next.sectionId && next.sectionName) {
    const section = await prisma.section.findFirst({
      where: {
        tenantId: ctx.tenantId,
        sectionName: { equals: String(next.sectionName).trim(), mode: 'insensitive' },
        ...(ctx.scopes?.unrestrictedSections === false
          ? { id: { in: ctx.scopes.sectionIds || [] } }
          : {}),
      },
      select: { id: true },
    });
    if (section) next.sectionId = section.id;
  }

  // Models often pass a grade UUID as sectionId ("Class 6" ≠ a section).
  if (next.sectionId) {
    const asSection = await prisma.section.findFirst({
      where: { tenantId: ctx.tenantId, id: String(next.sectionId) },
      select: { id: true },
    });
    if (!asSection) {
      const asGrade = await prisma.grade.findFirst({
        where: { tenantId: ctx.tenantId, id: String(next.sectionId) },
        select: { id: true },
      });
      if (asGrade) {
        if (!next.gradeId) next.gradeId = asGrade.id;
        delete next.sectionId;
      }
    }
  }

  if (!next.gradeId && next.gradeName) {
    const grade = await prisma.grade.findFirst({
      where: {
        tenantId: ctx.tenantId,
        gradeName: { contains: String(next.gradeName).trim(), mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (grade) next.gradeId = grade.id;
  }

  if (!next.studentId && (next.admissionNumber || next.studentName || next.personName)) {
    const found = await resolveStudents(ctx, {
      admissionNumber: next.admissionNumber || undefined,
      name: next.studentName || next.personName || undefined,
    });
    if (found.status === ENTITY_STATUS.AMBIGUOUS || (found.matches || []).length > 1) {
      ambiguous = { type: 'student', matches: found.matches || [] };
    } else if ((found.matches || []).length === 1) {
      next.studentId = found.matches[0].id;
    }
  }

  return { args: next, ambiguous };
}
