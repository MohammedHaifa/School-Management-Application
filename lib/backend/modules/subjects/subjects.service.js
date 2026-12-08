import { prisma } from "../../lib/prisma.js";

function normalizeApplicableGradeIds(isCommon, gradeIds) {
  if (isCommon) return [];
  if (!Array.isArray(gradeIds)) return [];
  return [...new Set(gradeIds.filter((id) => typeof id === "string" && id.trim()))];
}

async function assertGradesBelongToCourse(tenantId, courseId, gradeIds) {
  if (!gradeIds.length) return;
  const count = await prisma.grade.count({
    where: {
      tenantId,
      courseId,
      id: { in: gradeIds },
    },
  });
  if (count !== gradeIds.length) {
    throw new Error("One or more selected grades do not belong to the chosen course.");
  }
}

class SubjectsService {
  async createSubject(data, tenantId) {
    const { subjectName, courseId, isCommon } = data || {};
    const applicableGradeIds = normalizeApplicableGradeIds(
      Boolean(isCommon),
      data?.applicableGradeIds ?? data?.gradeIds
    );

    if (!isCommon && applicableGradeIds.length === 0) {
      throw new Error("Select at least one grade when the subject is not common across all grades.");
    }

    if (courseId && applicableGradeIds.length) {
      await assertGradesBelongToCourse(tenantId, courseId, applicableGradeIds);
    }

    const name = String(subjectName || "").trim();
    if (!name) throw new Error("Subject name is required.");
    const existing = await prisma.subject.findFirst({
      where: {
        tenantId,
        courseId,
        subjectName: { equals: name, mode: "insensitive" },
      },
      select: { id: true },
    });
    if (existing) {
      throw new Error(`A subject named '${name}' already exists for this course.`);
    }

    return prisma.subject.create({
      data: {
        tenantId,
        subjectName: name,
        courseId,
        isCommon: Boolean(isCommon),
        applicableGradeIds,
      },
    });
  }

  async getSubjects(tenantId, courseId) {
    const where = { tenantId };
    if (courseId) where.courseId = courseId;

    return prisma.subject.findMany({
      where,
      include: {
        course: {
          select: { courseName: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async getSubjectById(id, tenantId) {
    const row = await prisma.subject.findFirst({
      where: { id, tenantId },
      include: {
        course: {
          select: { courseName: true },
        },
      },
    });
    if (!row) throw new Error("Subject not found");
    return row;
  }

  async getSubjectsByCourse(courseId, tenantId) {
    // Return empty list (not error) when course has no subjects yet
    return prisma.subject.findMany({
      where: { courseId, tenantId },
      include: {
        course: {
          select: { courseName: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async updateSubject(id, data, tenantId) {
    const existing = await prisma.subject.findFirst({
      where: { id, tenantId },
    });
    if (!existing) throw new Error("Subject not found");

    const { subjectName, courseId, isCommon } = data || {};
    const updates = { subjectName, courseId, isCommon };
    Object.keys(updates).forEach((k) => updates[k] === undefined && delete updates[k]);

    if (updates.subjectName !== undefined) {
      const name = String(updates.subjectName).trim();
      if (!name) throw new Error("Subject name is required.");
      const nextCourseId = updates.courseId !== undefined ? updates.courseId : existing.courseId;
      const dup = await prisma.subject.findFirst({
        where: {
          tenantId,
          courseId: nextCourseId,
          subjectName: { equals: name, mode: "insensitive" },
          NOT: { id },
        },
        select: { id: true },
      });
      if (dup) throw new Error(`A subject named '${name}' already exists for this course.`);
      updates.subjectName = name;
    }

    const nextIsCommon =
      updates.isCommon !== undefined ? Boolean(updates.isCommon) : existing.isCommon;
    const nextCourseId = updates.courseId !== undefined ? updates.courseId : existing.courseId;
    const gradeIdsProvided =
      data?.applicableGradeIds !== undefined || data?.gradeIds !== undefined;

    if (gradeIdsProvided || updates.isCommon !== undefined) {
      const applicableGradeIds = normalizeApplicableGradeIds(
        nextIsCommon,
        gradeIdsProvided
          ? data?.applicableGradeIds ?? data?.gradeIds
          : existing.applicableGradeIds
      );

      if (!nextIsCommon && applicableGradeIds.length === 0) {
        throw new Error(
          "Select at least one grade when the subject is not common across all grades."
        );
      }

      if (applicableGradeIds.length) {
        await assertGradesBelongToCourse(tenantId, nextCourseId, applicableGradeIds);
      }

      updates.applicableGradeIds = applicableGradeIds;
      updates.isCommon = nextIsCommon;
    }

    await prisma.subject.update({
      where: { id },
      data: updates,
    });

    return prisma.subject.findFirst({
      where: { id, tenantId },
      include: {
        course: {
          select: { courseName: true },
        },
      },
    });
  }

  async deleteSubject(id, tenantId) {
    const existing = await prisma.subject.findFirst({
      where: { id, tenantId },
    });
    if (!existing) throw new Error("Subject not found");

    await prisma.subject.delete({ where: { id } });
    return existing;
  }

  async getCommonSubjects(tenantId) {
    return prisma.subject.findMany({
      where: { tenantId, isCommon: true },
      include: {
        course: {
          select: { courseName: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }
}

export default new SubjectsService();
