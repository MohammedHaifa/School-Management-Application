import { prisma } from "../../lib/prisma.js";

const planInclude = {
  sectionSubject: {
    include: {
      section: {
        include: {
          grade: { select: { id: true, gradeName: true, courseId: true } },
        },
      },
      subject: { select: { id: true, subjectName: true } },
    },
  },
  academicYear: { select: { id: true, name: true, status: true } },
  units: {
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      topics: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      },
    },
  },
};

function normalizeLabel(label) {
  return String(label || "")
    .trim()
    .replace(/\s+/g, " ");
}

function computeCoverage(units = []) {
  const topics = units.flatMap((u) => u.topics || []);
  if (!topics.length) {
    return { totalTopics: 0, doneTopics: 0, coveragePercent: null };
  }
  const doneTopics = topics.filter((t) => t.status === "done").length;
  return {
    totalTopics: topics.length,
    doneTopics,
    coveragePercent: Math.round((doneTopics / topics.length) * 100),
  };
}

function mapTopic(t) {
  if (!t) return null;
  return {
    id: t.id,
    tenantId: t.tenantId,
    unitId: t.unitId,
    title: t.title,
    sortOrder: t.sortOrder,
    status: t.status,
    completedAt: t.completedAt,
    completedById: t.completedById,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

function mapUnit(u) {
  if (!u) return null;
  return {
    id: u.id,
    tenantId: u.tenantId,
    planId: u.planId,
    title: u.title,
    sortOrder: u.sortOrder,
    plannedHours: u.plannedHours,
    notes: u.notes,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
    topics: (u.topics || []).map(mapTopic),
  };
}

function mapPlan(row, { includeUnits = true } = {}) {
  if (!row) return null;
  const units = includeUnits ? (row.units || []).map(mapUnit) : undefined;
  const coverage = computeCoverage(row.units || []);
  return {
    id: row.id,
    tenantId: row.tenantId,
    academicYearId: row.academicYearId,
    sectionSubjectId: row.sectionSubjectId,
    title: row.title,
    status: row.status,
    createdById: row.createdById,
    updatedById: row.updatedById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    academicYear: row.academicYear || null,
    sectionSubject: row.sectionSubject
      ? {
          id: row.sectionSubject.id,
          sectionId: row.sectionSubject.sectionId,
          subjectId: row.sectionSubject.subjectId,
          section: row.sectionSubject.section
            ? {
                id: row.sectionSubject.section.id,
                sectionName: row.sectionSubject.section.sectionName,
                grade: row.sectionSubject.section.grade || null,
              }
            : null,
          subject: row.sectionSubject.subject || null,
        }
      : null,
    ...coverage,
    unitCount: (row.units || []).length,
    ...(includeUnits ? { units } : {}),
  };
}

class SyllabusService {
  /**
   * Save/reuse a title tag for a subject. subjectId is always inferred from the plan — never asked in UI.
   */
  async rememberTitleTag(tenantId, kind, label, subjectId) {
    const cleaned = normalizeLabel(label);
    if (!cleaned) return null;
    if (kind !== "unit" && kind !== "topic") {
      throw new Error("kind must be 'unit' or 'topic'.");
    }
    if (!subjectId) throw new Error("subjectId is required for title tags.");
    const labelNormalized = cleaned.toLowerCase();

    return prisma.syllabusTitleTag.upsert({
      where: {
        uniqueSyllabusTitleTag: {
          tenantId,
          subjectId,
          kind,
          labelNormalized,
        },
      },
      create: {
        tenantId,
        subjectId,
        kind,
        label: cleaned,
        labelNormalized,
        useCount: 1,
      },
      update: {
        useCount: { increment: 1 },
      },
    });
  }

  async listTitleTags(tenantId, { kind, q, subjectId } = {}) {
    if (!kind || (kind !== "unit" && kind !== "topic")) {
      throw new Error("kind query param is required (unit|topic).");
    }
    if (!subjectId) {
      throw new Error("subjectId query param is required (from the current plan's subject).");
    }
    const where = { tenantId, kind, subjectId };
    const query = normalizeLabel(q || "");
    if (query) {
      where.labelNormalized = { contains: query.toLowerCase() };
    }
    const rows = await prisma.syllabusTitleTag.findMany({
      where,
      orderBy: [{ useCount: "desc" }, { label: "asc" }],
      take: 20,
    });
    return rows.map((r) => ({
      id: r.id,
      subjectId: r.subjectId,
      kind: r.kind,
      label: r.label,
      useCount: r.useCount,
    }));
  }

  async getPlanSubjectId(planId, tenantId) {
    const plan = await prisma.syllabusPlan.findFirst({
      where: { id: planId, tenantId },
      select: {
        sectionSubject: { select: { subjectId: true } },
      },
    });
    return plan?.sectionSubject?.subjectId || null;
  }

  async getPlanById(id, tenantId, { publishedOnly = false } = {}) {
    const row = await prisma.syllabusPlan.findFirst({
      where: {
        id,
        tenantId,
        ...(publishedOnly ? { status: "published" } : {}),
      },
      include: planInclude,
    });
    return mapPlan(row);
  }

  async listPlans(tenantId, filters = {}) {
    const where = { tenantId };
    if (filters.academicYearId) where.academicYearId = filters.academicYearId;
    if (filters.sectionSubjectId) where.sectionSubjectId = filters.sectionSubjectId;
    if (filters.status) where.status = filters.status;

    if (filters.sectionId || filters.subjectId || filters.gradeId || filters.courseId) {
      where.sectionSubject = {};
      if (filters.sectionId) where.sectionSubject.sectionId = filters.sectionId;
      if (filters.subjectId) where.sectionSubject.subjectId = filters.subjectId;
      if (filters.gradeId || filters.courseId) {
        where.sectionSubject.section = {};
        if (filters.gradeId) where.sectionSubject.section.gradeId = filters.gradeId;
        if (filters.courseId) {
          where.sectionSubject.section.grade = { courseId: filters.courseId };
        }
      }
    }

    const rows = await prisma.syllabusPlan.findMany({
      where,
      include: planInclude,
      orderBy: { updatedAt: "desc" },
    });
    return rows.map((r) => mapPlan(r, { includeUnits: false }));
  }

  async createPlan(data, tenantId, userId) {
    const { academicYearId, sectionSubjectId, title, copyFromPlanId } = data || {};
    if (!academicYearId) throw new Error("academicYearId is required.");
    if (!sectionSubjectId) throw new Error("sectionSubjectId is required.");

    const [ay, ss] = await Promise.all([
      prisma.academicYear.findFirst({ where: { id: academicYearId, tenantId }, select: { id: true } }),
      prisma.sectionSubject.findFirst({
        where: { id: sectionSubjectId, tenantId },
        select: { id: true, subjectId: true },
      }),
    ]);
    if (!ay) throw new Error("Academic year not found.");
    if (!ss) throw new Error("Section subject not found.");

    const existing = await prisma.syllabusPlan.findFirst({
      where: { tenantId, academicYearId, sectionSubjectId },
      select: { id: true },
    });
    if (existing) {
      throw new Error("A syllabus plan already exists for this section-subject and academic year.");
    }

    let source = null;
    if (copyFromPlanId) {
      source = await prisma.syllabusPlan.findFirst({
        where: { id: copyFromPlanId, tenantId },
        include: {
          units: {
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
            include: {
              topics: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
            },
          },
          sectionSubject: { select: { subjectId: true } },
        },
      });
      if (!source) throw new Error("Source plan not found.");
      // Prefer same subject; still allow cross-subject copy if user insists
    }

    const plan = await prisma.$transaction(async (tx) => {
      const created = await tx.syllabusPlan.create({
        data: {
          tenantId,
          academicYearId,
          sectionSubjectId,
          title: title ? normalizeLabel(title) : null,
          status: "draft",
          createdById: userId || null,
          updatedById: userId || null,
        },
      });

      if (source?.units?.length) {
        for (const unit of source.units) {
          const newUnit = await tx.syllabusUnit.create({
            data: {
              tenantId,
              planId: created.id,
              title: unit.title,
              sortOrder: unit.sortOrder,
              plannedHours: unit.plannedHours,
              notes: unit.notes,
            },
          });
          if (unit.topics?.length) {
            await tx.syllabusTopic.createMany({
              data: unit.topics.map((t) => ({
                tenantId,
                unitId: newUnit.id,
                title: t.title,
                sortOrder: t.sortOrder,
                status: "planned",
                completedAt: null,
                completedById: null,
              })),
            });
          }
        }
      }

      return created;
    });

    return this.getPlanById(plan.id, tenantId);
  }

  async updatePlan(id, data, tenantId, userId) {
    const existing = await prisma.syllabusPlan.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!existing) return null;

    const patch = { updatedById: userId || null };
    if (data.title !== undefined) {
      patch.title = data.title === null || data.title === "" ? null : normalizeLabel(data.title);
    }
    if (data.status !== undefined) {
      if (data.status !== "draft" && data.status !== "published") {
        throw new Error("status must be draft or published.");
      }
      patch.status = data.status;
    }

    await prisma.syllabusPlan.update({
      where: { id },
      data: patch,
    });
    return this.getPlanById(id, tenantId);
  }

  async deletePlan(id, tenantId) {
    const existing = await prisma.syllabusPlan.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!existing) return false;
    await prisma.syllabusPlan.delete({ where: { id } });
    return true;
  }

  async addUnit(planId, data, tenantId, userId) {
    const plan = await prisma.syllabusPlan.findFirst({
      where: { id: planId, tenantId },
      select: {
        id: true,
        sectionSubject: { select: { subjectId: true } },
      },
    });
    if (!plan) throw new Error("Plan not found.");
    const subjectId = plan.sectionSubject?.subjectId;
    if (!subjectId) throw new Error("Plan is missing a subject.");

    const title = normalizeLabel(data?.title);
    if (!title) throw new Error("title is required.");

    let sortOrder = data?.sortOrder;
    if (sortOrder === undefined || sortOrder === null) {
      const agg = await prisma.syllabusUnit.aggregate({
        where: { tenantId, planId },
        _max: { sortOrder: true },
      });
      sortOrder = (agg._max.sortOrder ?? -1) + 1;
    }

    const unit = await prisma.syllabusUnit.create({
      data: {
        tenantId,
        planId,
        title,
        sortOrder,
        plannedHours: data?.plannedHours ?? null,
        notes: data?.notes ? String(data.notes) : null,
      },
      include: { topics: true },
    });

    await this.rememberTitleTag(tenantId, "unit", title, subjectId);
    await prisma.syllabusPlan.update({
      where: { id: planId },
      data: { updatedById: userId || null },
    });

    return mapUnit(unit);
  }

  async updateUnit(unitId, data, tenantId, userId) {
    const unit = await prisma.syllabusUnit.findFirst({
      where: { id: unitId, tenantId },
      select: {
        id: true,
        planId: true,
        plan: { select: { sectionSubject: { select: { subjectId: true } } } },
      },
    });
    if (!unit) return null;
    const subjectId = unit.plan?.sectionSubject?.subjectId;

    const patch = {};
    if (data.title !== undefined) {
      const title = normalizeLabel(data.title);
      if (!title) throw new Error("title cannot be empty.");
      patch.title = title;
    }
    if (data.sortOrder !== undefined) patch.sortOrder = Number(data.sortOrder);
    if (data.plannedHours !== undefined) {
      patch.plannedHours = data.plannedHours === null || data.plannedHours === "" ? null : Number(data.plannedHours);
    }
    if (data.notes !== undefined) patch.notes = data.notes === null ? null : String(data.notes);

    const updated = await prisma.syllabusUnit.update({
      where: { id: unitId },
      data: patch,
      include: {
        topics: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      },
    });

    if (patch.title && subjectId) {
      await this.rememberTitleTag(tenantId, "unit", patch.title, subjectId);
    }
    await prisma.syllabusPlan.update({
      where: { id: unit.planId },
      data: { updatedById: userId || null },
    });

    return mapUnit(updated);
  }

  async deleteUnit(unitId, tenantId) {
    const unit = await prisma.syllabusUnit.findFirst({
      where: { id: unitId, tenantId },
      select: { id: true },
    });
    if (!unit) return false;
    await prisma.syllabusUnit.delete({ where: { id: unitId } });
    return true;
  }

  async addTopic(unitId, data, tenantId, userId) {
    const unit = await prisma.syllabusUnit.findFirst({
      where: { id: unitId, tenantId },
      select: {
        id: true,
        planId: true,
        plan: { select: { sectionSubject: { select: { subjectId: true } } } },
      },
    });
    if (!unit) throw new Error("Unit not found.");
    const subjectId = unit.plan?.sectionSubject?.subjectId;
    if (!subjectId) throw new Error("Plan is missing a subject.");

    const title = normalizeLabel(data?.title);
    if (!title) throw new Error("title is required.");

    let sortOrder = data?.sortOrder;
    if (sortOrder === undefined || sortOrder === null) {
      const agg = await prisma.syllabusTopic.aggregate({
        where: { tenantId, unitId },
        _max: { sortOrder: true },
      });
      sortOrder = (agg._max.sortOrder ?? -1) + 1;
    }

    const topic = await prisma.syllabusTopic.create({
      data: {
        tenantId,
        unitId,
        title,
        sortOrder,
        status: "planned",
      },
    });

    await this.rememberTitleTag(tenantId, "topic", title, subjectId);
    await prisma.syllabusPlan.update({
      where: { id: unit.planId },
      data: { updatedById: userId || null },
    });

    return mapTopic(topic);
  }

  async updateTopic(topicId, data, tenantId, userId) {
    const topic = await prisma.syllabusTopic.findFirst({
      where: { id: topicId, tenantId },
      include: {
        unit: {
          select: {
            planId: true,
            plan: { select: { sectionSubject: { select: { subjectId: true } } } },
          },
        },
      },
    });
    if (!topic) return null;
    const subjectId = topic.unit?.plan?.sectionSubject?.subjectId;

    const patch = {};
    if (data.title !== undefined) {
      const title = normalizeLabel(data.title);
      if (!title) throw new Error("title cannot be empty.");
      patch.title = title;
    }
    if (data.sortOrder !== undefined) patch.sortOrder = Number(data.sortOrder);
    if (data.status !== undefined) {
      if (!["planned", "in_progress", "done"].includes(data.status)) {
        throw new Error("status must be planned, in_progress, or done.");
      }
      patch.status = data.status;
      if (data.status === "done") {
        patch.completedAt = new Date();
        patch.completedById = userId || null;
      } else {
        patch.completedAt = null;
        patch.completedById = null;
      }
    }

    const updated = await prisma.syllabusTopic.update({
      where: { id: topicId },
      data: patch,
    });

    if (patch.title && subjectId) {
      await this.rememberTitleTag(tenantId, "topic", patch.title, subjectId);
    }
    await prisma.syllabusPlan.update({
      where: { id: topic.unit.planId },
      data: { updatedById: userId || null },
    });

    return mapTopic(updated);
  }

  async deleteTopic(topicId, tenantId) {
    const topic = await prisma.syllabusTopic.findFirst({
      where: { id: topicId, tenantId },
      select: { id: true },
    });
    if (!topic) return false;
    await prisma.syllabusTopic.delete({ where: { id: topicId } });
    return true;
  }

  /**
   * Teachers with only progress permission may update topics for assigned section-subjects.
   * Users with syllabus:write skip this check (enforced at route).
   */
  async assertCanProgressPlan(planId, tenantId, userId) {
    const plan = await prisma.syllabusPlan.findFirst({
      where: { id: planId, tenantId },
      select: { id: true, sectionSubjectId: true, academicYearId: true },
    });
    if (!plan) throw new Error("Plan not found.");

    const teacher = await prisma.teacher.findFirst({
      where: { userId, tenantId },
      select: { id: true },
    });
    if (!teacher) {
      // Non-teacher staff with progress/write: allow (admin coordinator etc.)
      return plan;
    }

    const assignment = await prisma.teacherAssignment.findFirst({
      where: {
        tenantId,
        teacherId: teacher.id,
        sectionSubjectId: plan.sectionSubjectId,
        academicYearId: plan.academicYearId,
      },
      select: { id: true },
    });
    if (!assignment) {
      throw new Error("You are not assigned to this section-subject for the plan's academic year.");
    }
    return plan;
  }

  async getTopicWithPlan(topicId, tenantId) {
    return prisma.syllabusTopic.findFirst({
      where: { id: topicId, tenantId },
      include: {
        unit: { select: { id: true, planId: true } },
      },
    });
  }

  async getParentSyllabus(userId, tenantId, { enrollmentId } = {}) {
    const parent = await prisma.parent.findFirst({
      where: { userId, tenantId },
      include: {
        students: {
          include: {
            student: {
              include: {
                enrollments: {
                  where: { status: "active" },
                  include: {
                    section: {
                      select: {
                        id: true,
                        sectionName: true,
                        grade: { select: { id: true, gradeName: true } },
                      },
                    },
                    academicYear: { select: { id: true, name: true, status: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!parent) throw new Error("Parent profile not found.");

    const children = parent.students.flatMap((sp) => {
      const student = sp.student;
      return (student.enrollments || []).map((en) => ({
        enrollmentId: en.id,
        studentId: student.id,
        studentName: [student.firstName, student.middleName, student.lastName].filter(Boolean).join(" "),
        sectionId: en.sectionId,
        sectionName: en.section?.sectionName || null,
        gradeName: en.section?.grade?.gradeName || null,
        academicYearId: en.academicYearId,
        academicYearName: en.academicYear?.name || null,
      }));
    });

    let target = children;
    if (enrollmentId) {
      target = children.filter((c) => c.enrollmentId === enrollmentId);
      if (!target.length) throw new Error("Enrollment not found for this parent.");
    }

    const result = [];
    for (const child of target) {
      const sectionSubjects = await prisma.sectionSubject.findMany({
        where: { tenantId, sectionId: child.sectionId },
        include: {
          subject: { select: { id: true, subjectName: true } },
        },
      });

      const plans = await prisma.syllabusPlan.findMany({
        where: {
          tenantId,
          academicYearId: child.academicYearId,
          status: "published",
          sectionSubjectId: { in: sectionSubjects.map((s) => s.id) },
        },
        include: planInclude,
      });

      const bySs = new Map(plans.map((p) => [p.sectionSubjectId, p]));

      result.push({
        ...child,
        subjects: sectionSubjects.map((ss) => {
          const plan = bySs.get(ss.id);
          return {
            sectionSubjectId: ss.id,
            subjectId: ss.subjectId,
            subjectName: ss.subject?.subjectName || null,
            plan: plan ? mapPlan(plan) : null,
          };
        }),
      });
    }

    return result;
  }
}

export default new SyllabusService();
