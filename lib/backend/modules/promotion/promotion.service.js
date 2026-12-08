import { prisma } from "../../lib/prisma.js";

const ACTIONS = new Set(["promote", "repeat", "graduate", "left"]);

function mapGrade(row) {
  return {
    id: row.id,
    courseId: row.courseId,
    gradeName: row.gradeName,
    sortOrder: row.sortOrder ?? 0,
    nextGradeId: row.nextGradeId ?? null,
    courseName: row.course?.courseName || null,
    nextGradeName: row.nextGrade?.gradeName || null,
  };
}

class PromotionService {
  async getPathway(tenantId) {
    const grades = await prisma.grade.findMany({
      where: { tenantId },
      include: {
        course: { select: { courseName: true } },
        nextGrade: { select: { id: true, gradeName: true } },
      },
      orderBy: [{ sortOrder: "asc" }, { gradeName: "asc" }],
    });
    return grades.map(mapGrade);
  }

  async savePathway(tenantId, items = []) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error("Grade pathway is required.");
    }

    const existing = await prisma.grade.findMany({
      where: { tenantId },
      select: { id: true, courseId: true },
    });
    const byId = new Map(existing.map((g) => [g.id, g]));

    for (const item of items) {
      if (!byId.has(item.gradeId)) {
        throw new Error("One or more grades were not found.");
      }
      if (item.nextGradeId) {
        const next = byId.get(item.nextGradeId);
        if (!next) throw new Error("Next grade was not found.");
        if (item.nextGradeId === item.gradeId) {
          throw new Error("A grade cannot promote into itself.");
        }
      }
    }

    await prisma.$transaction(
      items.map((item, index) =>
        prisma.grade.update({
          where: { id: item.gradeId },
          data: {
            sortOrder: Number.isFinite(Number(item.sortOrder))
              ? Number(item.sortOrder)
              : index,
            nextGradeId: item.nextGradeId || null,
          },
        }),
      ),
    );

    return this.getPathway(tenantId);
  }

  async preview(tenantId, sourceYearId) {
    if (!sourceYearId) throw new Error("Source academic year is required.");

    const [pathway, enrollments, sections] = await Promise.all([
      this.getPathway(tenantId),
      prisma.studentEnrollment.findMany({
        where: { tenantId, academicYearId: sourceYearId, status: "active" },
        include: {
          student: { select: { id: true, firstName: true, lastName: true, admissionNumber: true } },
          grade: { select: { id: true, gradeName: true } },
          section: { select: { id: true, sectionName: true } },
        },
        orderBy: [{ gradeId: "asc" }, { rollNumber: "asc" }],
      }),
      prisma.section.findMany({
        where: { tenantId },
        select: { id: true, gradeId: true, sectionName: true },
      }),
    ]);

    const nextByGrade = new Map(pathway.map((g) => [g.id, g]));
    const sectionsByGrade = new Map();
    for (const section of sections) {
      if (!sectionsByGrade.has(section.gradeId)) sectionsByGrade.set(section.gradeId, []);
      sectionsByGrade.get(section.gradeId).push(section);
    }

    const students = enrollments.map((row) => {
      const path = nextByGrade.get(row.gradeId);
      const nextGradeId = path?.nextGradeId || null;
      const action = nextGradeId ? "promote" : "graduate";
      const sameName = nextGradeId
        ? (sectionsByGrade.get(nextGradeId) || []).find(
            (s) =>
              s.sectionName.trim().toLowerCase() ===
              (row.section?.sectionName || "").trim().toLowerCase(),
          )
        : null;
      return {
        enrollmentId: row.id,
        studentId: row.studentId,
        studentName: [row.student?.firstName, row.student?.lastName].filter(Boolean).join(" "),
        admissionNumber: row.student?.admissionNumber || null,
        rollNumber: row.rollNumber || null,
        gradeId: row.gradeId,
        gradeName: row.grade?.gradeName || null,
        sectionId: row.sectionId,
        sectionName: row.section?.sectionName || null,
        suggestedAction: action,
        targetGradeId: nextGradeId,
        targetSectionId: sameName?.id || null,
      };
    });

    return { pathway, students };
  }

  async apply(tenantId, userId, data = {}) {
    const { sourceYearId, targetYearId, decisions } = data;
    if (!sourceYearId) throw new Error("Source academic year is required.");
    if (!targetYearId) throw new Error("Target academic year is required.");
    if (sourceYearId === targetYearId) {
      throw new Error("Source and target years must be different.");
    }
    if (!Array.isArray(decisions) || decisions.length === 0) {
      throw new Error("At least one student decision is required.");
    }

    const [sourceYear, targetYear] = await Promise.all([
      prisma.academicYear.findFirst({ where: { id: sourceYearId, tenantId } }),
      prisma.academicYear.findFirst({ where: { id: targetYearId, tenantId } }),
    ]);
    if (!sourceYear) throw new Error("Source academic year was not found.");
    if (!targetYear) throw new Error("Target academic year was not found.");
    if (targetYear.status === "archived") {
      throw new Error("Cannot promote into an archived academic year.");
    }

    const enrollmentIds = decisions.map((d) => d.enrollmentId);
    const enrollments = await prisma.studentEnrollment.findMany({
      where: { tenantId, academicYearId: sourceYearId, id: { in: enrollmentIds } },
    });
    const enrollmentById = new Map(enrollments.map((e) => [e.id, e]));

    const existingTarget = await prisma.studentEnrollment.findMany({
      where: {
        tenantId,
        academicYearId: targetYearId,
        studentId: { in: enrollments.map((e) => e.studentId) },
      },
      select: { studentId: true },
    });
    const alreadyInTarget = new Set(existingTarget.map((e) => e.studentId));

    const sections = await prisma.section.findMany({
      where: { tenantId },
      select: { id: true, gradeId: true },
    });
    const sectionById = new Map(sections.map((s) => [s.id, s]));
    const pathway = await this.getPathway(tenantId);
    const nextByGrade = new Map(pathway.map((g) => [g.id, g.nextGradeId]));

    const summary = { promoted: 0, repeated: 0, graduated: 0, left: 0, skipped: 0 };

    await prisma.$transaction(async (tx) => {
      for (const decision of decisions) {
        const action = String(decision.action || "");
        if (!ACTIONS.has(action)) {
          throw new Error(`Unknown action: ${action}`);
        }
        const current = enrollmentById.get(decision.enrollmentId);
        if (!current) {
          summary.skipped += 1;
          continue;
        }

        if (action === "promote" || action === "repeat") {
          if (alreadyInTarget.has(current.studentId)) {
            summary.skipped += 1;
            continue;
          }

          const targetGradeId =
            action === "repeat"
              ? current.gradeId
              : decision.targetGradeId || nextByGrade.get(current.gradeId);
          if (!targetGradeId) {
            throw new Error("Promote requires a next grade on the pathway.");
          }

          const targetSectionId =
            action === "repeat"
              ? current.sectionId
              : decision.targetSectionId;
          if (!targetSectionId) {
            throw new Error("Promote requires a target section.");
          }
          const targetSection = sectionById.get(targetSectionId);
          if (!targetSection || targetSection.gradeId !== targetGradeId) {
            throw new Error("Target section does not belong to the target grade.");
          }

          await tx.studentEnrollment.update({
            where: { id: current.id },
            data: {
              status: "promoted",
              leftAt: new Date(),
              updatedById: userId || null,
            },
          });
          await tx.studentEnrollment.create({
            data: {
              tenantId,
              studentId: current.studentId,
              academicYearId: targetYearId,
              gradeId: targetGradeId,
              sectionId: targetSectionId,
              status: "active",
              schoolTransportOptedIn: !!current.schoolTransportOptedIn,
              hostelOptedIn: !!current.hostelOptedIn,
              createdById: userId || null,
              updatedById: userId || null,
            },
          });
          await tx.student.update({
            where: { id: current.studentId },
            data: {
              gradeId: targetGradeId,
              sectionId: targetSectionId,
              status: "active",
              updatedById: userId || null,
            },
          });
          alreadyInTarget.add(current.studentId);
          if (action === "repeat") summary.repeated += 1;
          else summary.promoted += 1;
          continue;
        }

        await tx.studentEnrollment.update({
          where: { id: current.id },
          data: {
            status: action === "left" ? "left" : "promoted",
            leftAt: new Date(),
            updatedById: userId || null,
          },
        });
        await tx.student.update({
          where: { id: current.studentId },
          data: {
            status: "inactive",
            updatedById: userId || null,
          },
        });
        if (action === "left") summary.left += 1;
        else summary.graduated += 1;
      }
    });

    return summary;
  }
}

export default new PromotionService();
