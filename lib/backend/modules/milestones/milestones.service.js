import { prisma } from "../../lib/prisma.js";

/** Start of UTC calendar day */
function startOfUtcDay(d) {
  const x = d instanceof Date ? new Date(d) : new Date(d);
  return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()));
}

/** Monday of the week containing `date` (UTC). Week starts Monday. */
function mondayOfWeek(date) {
  const d = startOfUtcDay(date);
  const day = d.getUTCDay(); // 0 Sun .. 6 Sat
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}

function addDays(date, n) {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d;
}

function formatDate(d) {
  return d.toISOString().slice(0, 10);
}

/**
 * Build week list for an academic year.
 * weekNumber 1 = week containing AY startDate (Mon–Sun).
 */
function buildWeeks(ayStart, ayEnd) {
  const startMon = mondayOfWeek(ayStart);
  const end = startOfUtcDay(ayEnd);
  const weeks = [];
  let n = 1;
  let cursor = startMon;
  while (cursor <= end && n <= 60) {
    const weekEnd = addDays(cursor, 6);
    weeks.push({
      weekNumber: n,
      startDate: formatDate(cursor),
      endDate: formatDate(weekEnd > end ? end : weekEnd),
    });
    cursor = addDays(cursor, 7);
    n += 1;
  }
  return weeks;
}

function weekForDate(weeks, dateStr) {
  const d = dateStr.slice(0, 10);
  return weeks.find((w) => d >= w.startDate && d <= w.endDate) || null;
}

function normalizeText(s) {
  return String(s || "").trim().replace(/\s+/g, " ");
}

const milestoneInclude = {
  units: {
    include: {
      unit: { select: { id: true, title: true, planId: true, sortOrder: true } },
    },
  },
  topics: {
    include: {
      topic: {
        select: {
          id: true,
          title: true,
          unitId: true,
          sortOrder: true,
          unit: { select: { id: true, title: true } },
        },
      },
    },
  },
  section: {
    include: {
      grade: { select: { id: true, gradeName: true, courseId: true } },
    },
  },
  subject: { select: { id: true, subjectName: true } },
  academicYear: { select: { id: true, name: true, startDate: true, endDate: true } },
};

function mapMilestone(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    academicYearId: row.academicYearId,
    sectionId: row.sectionId,
    subjectId: row.subjectId,
    weekNumber: row.weekNumber,
    title: row.title,
    notes: row.notes,
    createdById: row.createdById,
    updatedById: row.updatedById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    unitIds: (row.units || []).map((u) => u.unitId),
    topicIds: (row.topics || []).map((t) => t.topicId),
    units: (row.units || []).map((u) => ({
      id: u.unit?.id || u.unitId,
      title: u.unit?.title || null,
    })),
    topics: (row.topics || []).map((t) => ({
      id: t.topic?.id || t.topicId,
      title: t.topic?.title || null,
      unitId: t.topic?.unitId || null,
      unitTitle: t.topic?.unit?.title || null,
    })),
    section: row.section
      ? {
          id: row.section.id,
          sectionName: row.section.sectionName,
          grade: row.section.grade || null,
        }
      : null,
    subject: row.subject || null,
    academicYear: row.academicYear
      ? {
          id: row.academicYear.id,
          name: row.academicYear.name,
        }
      : null,
  };
}

class MilestonesService {
  async getAcademicYear(tenantId, academicYearId) {
    const ay = await prisma.academicYear.findFirst({
      where: { id: academicYearId, tenantId },
    });
    if (!ay) throw new Error("Academic year not found.");
    return ay;
  }

  async listWeeks(tenantId, academicYearId) {
    const ay = await this.getAcademicYear(tenantId, academicYearId);
    return buildWeeks(ay.startDate, ay.endDate);
  }

  async currentWeekNumber(tenantId, academicYearId) {
    const weeks = await this.listWeeks(tenantId, academicYearId);
    const today = formatDate(new Date());
    const w = weekForDate(weeks, today);
    return w?.weekNumber || weeks[0]?.weekNumber || 1;
  }

  /**
   * Units/topics from syllabus plan for this section-subject + AY (any status plan preferred published).
   */
  async getSyllabusOptions(tenantId, { academicYearId, sectionId, subjectId }) {
    const ss = await prisma.sectionSubject.findFirst({
      where: { tenantId, sectionId, subjectId },
      select: { id: true },
    });
    if (!ss) {
      return { units: [], topics: [], planId: null, planStatus: null };
    }

    let plan = await prisma.syllabusPlan.findFirst({
      where: {
        tenantId,
        academicYearId,
        sectionSubjectId: ss.id,
        status: "published",
      },
      include: {
        units: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          include: {
            topics: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
          },
        },
      },
    });
    if (!plan) {
      plan = await prisma.syllabusPlan.findFirst({
        where: { tenantId, academicYearId, sectionSubjectId: ss.id },
        include: {
          units: {
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
            include: {
              topics: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
            },
          },
        },
      });
    }
    if (!plan) {
      return { units: [], topics: [], planId: null, planStatus: null };
    }

    const units = plan.units.map((u) => ({
      id: u.id,
      title: u.title,
      sortOrder: u.sortOrder,
    }));
    const topics = plan.units.flatMap((u) =>
      (u.topics || []).map((t) => ({
        id: t.id,
        title: t.title,
        unitId: u.id,
        unitTitle: u.title,
        sortOrder: t.sortOrder,
        status: t.status,
      }))
    );
    return {
      planId: plan.id,
      planStatus: plan.status,
      units,
      topics,
    };
  }

  async validateLinks(tenantId, { academicYearId, sectionId, subjectId, unitIds, topicIds }) {
    const uIds = Array.isArray(unitIds) ? [...new Set(unitIds.filter(Boolean))] : [];
    const tIds = Array.isArray(topicIds) ? [...new Set(topicIds.filter(Boolean))] : [];
    if (!uIds.length && !tIds.length) return { unitIds: [], topicIds: [] };

    const opts = await this.getSyllabusOptions(tenantId, {
      academicYearId,
      sectionId,
      subjectId,
    });
    const allowedUnits = new Set(opts.units.map((u) => u.id));
    const allowedTopics = new Set(opts.topics.map((t) => t.id));

    for (const id of uIds) {
      if (!allowedUnits.has(id)) {
        throw new Error("One or more units are not part of this section-subject syllabus plan.");
      }
    }
    for (const id of tIds) {
      if (!allowedTopics.has(id)) {
        throw new Error("One or more topics are not part of this section-subject syllabus plan.");
      }
    }
    return { unitIds: uIds, topicIds: tIds };
  }

  async listMilestones(tenantId, filters = {}) {
    const where = { tenantId };
    if (filters.academicYearId) where.academicYearId = filters.academicYearId;
    if (filters.sectionId) where.sectionId = filters.sectionId;
    if (filters.subjectId) where.subjectId = filters.subjectId;
    if (filters.weekNumber) where.weekNumber = Number(filters.weekNumber);

    const rows = await prisma.subjectMilestone.findMany({
      where,
      include: milestoneInclude,
      orderBy: [{ weekNumber: "asc" }, { updatedAt: "desc" }],
    });
    return rows.map(mapMilestone);
  }

  async getMilestone(id, tenantId) {
    const row = await prisma.subjectMilestone.findFirst({
      where: { id, tenantId },
      include: milestoneInclude,
    });
    return mapMilestone(row);
  }

  async upsertMilestone(data, tenantId, userId) {
    const academicYearId = data?.academicYearId;
    const sectionId = data?.sectionId;
    const subjectId = data?.subjectId;
    const weekNumber = Number(data?.weekNumber);
    const title = normalizeText(data?.title);
    const notes = data?.notes != null ? String(data.notes).trim() : null;

    if (!academicYearId) throw new Error("academicYearId is required.");
    if (!sectionId) throw new Error("sectionId is required.");
    if (!subjectId) throw new Error("subjectId is required.");
    if (!weekNumber || weekNumber < 1) throw new Error("weekNumber must be >= 1.");
    if (!title) throw new Error("title is required.");

    const ay = await this.getAcademicYear(tenantId, academicYearId);
    const weeks = buildWeeks(ay.startDate, ay.endDate);
    if (weekNumber > weeks.length) {
      throw new Error(`weekNumber must be between 1 and ${weeks.length} for this academic year.`);
    }

    const [section, subject, ss] = await Promise.all([
      prisma.section.findFirst({ where: { id: sectionId, tenantId }, select: { id: true } }),
      prisma.subject.findFirst({ where: { id: subjectId, tenantId }, select: { id: true } }),
      prisma.sectionSubject.findFirst({
        where: { tenantId, sectionId, subjectId },
        select: { id: true },
      }),
    ]);
    if (!section) throw new Error("Section not found.");
    if (!subject) throw new Error("Subject not found.");
    if (!ss) throw new Error("Subject is not assigned to this section.");

    const links = await this.validateLinks(tenantId, {
      academicYearId,
      sectionId,
      subjectId,
      unitIds: data?.unitIds,
      topicIds: data?.topicIds,
    });

    const existing = await prisma.subjectMilestone.findFirst({
      where: {
        tenantId,
        academicYearId,
        sectionId,
        subjectId,
        weekNumber,
      },
    });

    const milestone = await prisma.$transaction(async (tx) => {
      let row;
      if (existing) {
        row = await tx.subjectMilestone.update({
          where: { id: existing.id },
          data: {
            title,
            notes,
            updatedById: userId || null,
          },
        });
        await tx.subjectMilestoneUnit.deleteMany({
          where: { tenantId, milestoneId: row.id },
        });
        await tx.subjectMilestoneTopic.deleteMany({
          where: { tenantId, milestoneId: row.id },
        });
      } else {
        row = await tx.subjectMilestone.create({
          data: {
            tenantId,
            academicYearId,
            sectionId,
            subjectId,
            weekNumber,
            title,
            notes,
            createdById: userId || null,
            updatedById: userId || null,
          },
        });
      }

      if (links.unitIds.length) {
        await tx.subjectMilestoneUnit.createMany({
          data: links.unitIds.map((unitId) => ({
            tenantId,
            milestoneId: row.id,
            unitId,
          })),
        });
      }
      if (links.topicIds.length) {
        await tx.subjectMilestoneTopic.createMany({
          data: links.topicIds.map((topicId) => ({
            tenantId,
            milestoneId: row.id,
            topicId,
          })),
        });
      }
      return row;
    });

    return this.getMilestone(milestone.id, tenantId);
  }

  async updateMilestone(id, data, tenantId, userId) {
    const existing = await prisma.subjectMilestone.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return null;

    const title =
      data?.title !== undefined ? normalizeText(data.title) : existing.title;
    if (!title) throw new Error("title cannot be empty.");
    const notes =
      data?.notes !== undefined
        ? data.notes == null
          ? null
          : String(data.notes).trim()
        : existing.notes;

    let links = null;
    if (data?.unitIds !== undefined || data?.topicIds !== undefined) {
      const current = await this.getMilestone(id, tenantId);
      links = await this.validateLinks(tenantId, {
        academicYearId: existing.academicYearId,
        sectionId: existing.sectionId,
        subjectId: existing.subjectId,
        unitIds: data?.unitIds !== undefined ? data.unitIds : current.unitIds,
        topicIds: data?.topicIds !== undefined ? data.topicIds : current.topicIds,
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.subjectMilestone.update({
        where: { id },
        data: {
          title,
          notes,
          updatedById: userId || null,
        },
      });
      if (links) {
        await tx.subjectMilestoneUnit.deleteMany({
          where: { tenantId, milestoneId: id },
        });
        await tx.subjectMilestoneTopic.deleteMany({
          where: { tenantId, milestoneId: id },
        });
        if (links.unitIds.length) {
          await tx.subjectMilestoneUnit.createMany({
            data: links.unitIds.map((unitId) => ({
              tenantId,
              milestoneId: id,
              unitId,
            })),
          });
        }
        if (links.topicIds.length) {
          await tx.subjectMilestoneTopic.createMany({
            data: links.topicIds.map((topicId) => ({
              tenantId,
              milestoneId: id,
              topicId,
            })),
          });
        }
      }
    });

    return this.getMilestone(id, tenantId);
  }

  async deleteMilestone(id, tenantId) {
    const existing = await prisma.subjectMilestone.findFirst({
      where: { id, tenantId },
      select: { id: true },
    });
    if (!existing) return false;
    await prisma.subjectMilestone.delete({ where: { id } });
    return true;
  }

  /**
   * Progress matrix: each week with milestone + diary evidence + match status.
   * Diary types counted: classwork + homework only, same section+subject+AY, published.
   */
  async getProgress(tenantId, { academicYearId, sectionId, subjectId }) {
    if (!academicYearId || !sectionId || !subjectId) {
      throw new Error("academicYearId, sectionId, and subjectId are required.");
    }

    const ay = await this.getAcademicYear(tenantId, academicYearId);
    const weeks = buildWeeks(ay.startDate, ay.endDate);

    const milestones = await prisma.subjectMilestone.findMany({
      where: { tenantId, academicYearId, sectionId, subjectId },
      include: milestoneInclude,
    });
    const byWeek = Object.fromEntries(milestones.map((m) => [m.weekNumber, mapMilestone(m)]));

    const diaryEntries = await prisma.diaryEntry.findMany({
      where: {
        tenantId,
        academicYearId,
        sectionId,
        subjectId,
        status: "published",
        type: { in: ["classwork", "homework"] },
      },
      select: {
        id: true,
        entryDate: true,
        type: true,
        title: true,
        units: { include: { unit: { select: { id: true, title: true } } } },
        topics: {
          include: {
            topic: {
              select: {
                id: true,
                title: true,
                unit: { select: { title: true } },
              },
            },
          },
        },
      },
      orderBy: { entryDate: "asc" },
    });

    const diaryByWeek = {};
    for (const e of diaryEntries) {
      const dateStr = formatDate(startOfUtcDay(e.entryDate));
      const w = weekForDate(weeks, dateStr);
      if (!w) continue;
      if (!diaryByWeek[w.weekNumber]) diaryByWeek[w.weekNumber] = [];
      diaryByWeek[w.weekNumber].push({
        id: e.id,
        type: e.type,
        title: e.title,
        entryDate: dateStr,
        units: (e.units || []).map((u) => ({
          id: u.unit?.id || u.unitId,
          title: u.unit?.title || null,
        })),
        topics: (e.topics || []).map((t) => ({
          id: t.topic?.id || t.topicId,
          title: t.topic?.title || null,
          unitTitle: t.topic?.unit?.title || null,
        })),
      });
    }

    // Syllabus coverage
    const ss = await prisma.sectionSubject.findFirst({
      where: { tenantId, sectionId, subjectId },
      select: { id: true },
    });
    let syllabusCoverage = { done: 0, total: 0, percent: null, planId: null };
    if (ss) {
      const plan = await prisma.syllabusPlan.findFirst({
        where: {
          tenantId,
          academicYearId,
          sectionSubjectId: ss.id,
        },
        include: {
          units: { include: { topics: true } },
        },
      });
      if (plan) {
        const topics = plan.units.flatMap((u) => u.topics || []);
        const done = topics.filter((t) => t.status === "done").length;
        syllabusCoverage = {
          done,
          total: topics.length,
          percent: topics.length
            ? Math.round((done / topics.length) * 100)
            : null,
          planId: plan.id,
          planStatus: plan.status,
        };
      }
    }

    let onTrack = 0;
    let gap = 0;
    let diaryOnly = 0;
    let empty = 0;

    const matrix = weeks.map((w) => {
      const ms = byWeek[w.weekNumber] || null;
      const diary = diaryByWeek[w.weekNumber] || [];
      const hasMs = !!ms;
      const hasDiary = diary.length > 0;
      let matchStatus = "empty";
      if (hasMs && hasDiary) {
        matchStatus = "on_track";
        onTrack += 1;
      } else if (hasMs && !hasDiary) {
        matchStatus = "gap";
        gap += 1;
      } else if (!hasMs && hasDiary) {
        matchStatus = "diary_only";
        diaryOnly += 1;
      } else {
        empty += 1;
      }
      return {
        weekNumber: w.weekNumber,
        startDate: w.startDate,
        endDate: w.endDate,
        milestone: ms,
        diaryLogs: diary,
        diaryCount: diary.length,
        matchStatus,
      };
    });

    return {
      academicYearId,
      sectionId,
      subjectId,
      weeks: matrix,
      summary: {
        totalWeeks: weeks.length,
        onTrack,
        gap,
        diaryOnly,
        empty,
        syllabusCoverage,
      },
    };
  }

  async getParentThisWeek(userId, tenantId, { enrollmentId } = {}) {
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
                      include: {
                        grade: { select: { id: true, gradeName: true } },
                      },
                    },
                    academicYear: true,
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
        studentName: [student.firstName, student.middleName, student.lastName]
          .filter(Boolean)
          .join(" "),
        sectionId: en.sectionId,
        sectionName: en.section?.sectionName || null,
        gradeName: en.section?.grade?.gradeName || null,
        academicYearId: en.academicYearId,
        academicYear: en.academicYear,
      }));
    });

    let targets = children;
    if (enrollmentId) {
      targets = children.filter((c) => c.enrollmentId === enrollmentId);
      if (!targets.length) throw new Error("Enrollment not found for this parent.");
    }

    const result = [];
    for (const child of targets) {
      const weeks = buildWeeks(child.academicYear.startDate, child.academicYear.endDate);
      const today = formatDate(new Date());
      const current = weekForDate(weeks, today) || weeks[weeks.length - 1];
      const weekNumber = current?.weekNumber || 1;

      const sectionSubjects = await prisma.sectionSubject.findMany({
        where: { tenantId, sectionId: child.sectionId },
        include: { subject: { select: { id: true, subjectName: true } } },
      });

      const milestones = await prisma.subjectMilestone.findMany({
        where: {
          tenantId,
          academicYearId: child.academicYearId,
          sectionId: child.sectionId,
          weekNumber,
          subjectId: { in: sectionSubjects.map((s) => s.subjectId) },
        },
        include: milestoneInclude,
      });
      const bySubject = Object.fromEntries(
        milestones.map((m) => [m.subjectId, mapMilestone(m)])
      );

      // diary for week
      const weekStart = current.startDate;
      const weekEnd = current.endDate;
      const diary = await prisma.diaryEntry.findMany({
        where: {
          tenantId,
          academicYearId: child.academicYearId,
          sectionId: child.sectionId,
          status: "published",
          type: { in: ["classwork", "homework"] },
          entryDate: {
            gte: new Date(weekStart + "T00:00:00.000Z"),
            lte: new Date(weekEnd + "T00:00:00.000Z"),
          },
        },
        select: {
          id: true,
          subjectId: true,
          type: true,
          title: true,
          entryDate: true,
        },
      });

      result.push({
        enrollmentId: child.enrollmentId,
        studentId: child.studentId,
        studentName: child.studentName,
        sectionId: child.sectionId,
        sectionName: child.sectionName,
        gradeName: child.gradeName,
        academicYearId: child.academicYearId,
        weekNumber,
        weekStart,
        weekEnd,
        subjects: sectionSubjects.map((ss) => {
          const ms = bySubject[ss.subjectId] || null;
          const logs = diary
            .filter((d) => d.subjectId === ss.subjectId)
            .map((d) => ({
              id: d.id,
              type: d.type,
              title: d.title,
              entryDate: formatDate(startOfUtcDay(d.entryDate)),
            }));
          return {
            subjectId: ss.subjectId,
            subjectName: ss.subject?.subjectName || null,
            milestone: ms,
            diaryLogs: logs,
          };
        }),
      });
    }
    return result;
  }
}

export default new MilestonesService();
