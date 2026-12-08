import { prisma } from "../../lib/prisma.js";

const gradeInclude = { course: { select: { courseName: true } } };

class GradesService {
  async createGrade(data, tenantId) {
    const { courseId, gradeName } = data || {};

    if (!courseId) {
      throw new Error("courseId is required to create a grade.");
    }

    const name = String(gradeName || "").trim();
    if (!name) throw new Error("Grade name is required.");

    const duplicate = await prisma.grade.findFirst({
      where: { tenantId, courseId, gradeName: { equals: name, mode: "insensitive" } },
    });
    if (duplicate) {
      const course = await prisma.course.findUnique({
        where: { id: courseId },
        select: { courseName: true },
      });
      throw new Error(
        `Grade with the name '${name}' already exists for the course '${course ? course.courseName : "Unknown Course"}'.`
      );
    }

    const max = await prisma.grade.aggregate({
      where: { tenantId, courseId },
      _max: { sortOrder: true },
    });

    return prisma.grade.create({
      data: {
        tenantId,
        courseId,
        gradeName: name,
        sortOrder: (max._max.sortOrder ?? -1) + 1,
      },
      include: gradeInclude,
    });
  }

  async getGrades(tenantId, courseId) {
    const where = { tenantId };
    if (courseId) where.courseId = courseId;

    return prisma.grade.findMany({
      where,
      include: {
        ...gradeInclude,
        nextGrade: { select: { id: true, gradeName: true } },
      },
      orderBy: [{ sortOrder: "asc" }, { gradeName: "asc" }],
    });
  }

  async updateGrade(gradeId, data, tenantId) {
    const existing = await prisma.grade.findFirst({
      where: { id: gradeId, tenantId },
    });
    if (!existing) throw new Error("Grade not found or unauthorized");

    const { gradeName } = data || {};
    const updates = {};
    if (gradeName !== undefined) {
      const name = String(gradeName).trim();
      if (!name) throw new Error("Grade name is required.");
      if (name.toLowerCase() !== String(existing.gradeName || "").toLowerCase()) {
        const dup = await prisma.grade.findFirst({
          where: {
            tenantId,
            courseId: existing.courseId,
            gradeName: { equals: name, mode: "insensitive" },
            NOT: { id: gradeId },
          },
        });
        if (dup) {
          throw new Error("Grade with the same name already exists for this course.");
        }
      }
      updates.gradeName = name;
    }

    await prisma.grade.update({
      where: { id: gradeId },
      data: updates,
    });

    return prisma.grade.findFirst({
      where: { id: gradeId, tenantId },
      include: gradeInclude,
    });
  }

  async deleteGrade(gradeId, tenantId) {
    const existing = await prisma.grade.findFirst({
      where: { id: gradeId, tenantId },
    });
    if (!existing) throw new Error("Grade not found or unauthorized");

    await prisma.grade.delete({ where: { id: gradeId } });
    return { success: true };
  }

  async getGradeById(gradeId, tenantId) {
    const grade = await prisma.grade.findFirst({
      where: { id: gradeId, tenantId },
      include: gradeInclude,
    });
    if (!grade) throw new Error("Grade not found or unauthorized");
    return grade;
  }
}

export default new GradesService();
