import { prisma } from "../../lib/prisma.js";
import MilestonesService from "../milestones/milestones.service.js";

const ENTRY_TYPES = new Set(["homework", "classwork", "remark", "general"]);
const ENTRY_STATUSES = new Set(["draft", "published"]);

function parseDateOnly(value) {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  }
  const s = String(value).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatDateOnly(d) {
  if (!d) return null;
  const x = d instanceof Date ? d : new Date(d);
  return x.toISOString().slice(0, 10);
}

function normalizeText(s) {
  return String(s || "").trim().replace(/\s+/g, " ");
}

function mapEntry(row, { ackStats = null, myAck = null } = {}) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    academicYearId: row.academicYearId,
    sectionId: row.sectionId,
    subjectId: row.subjectId,
    entryDate: formatDateOnly(row.entryDate),
    type: row.type,
    title: row.title,
    body: row.body,
    status: row.status,
    publishedAt: row.publishedAt,
    createdById: row.createdById,
    updatedById: row.updatedById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    academicYear: row.academicYear
      ? {
          id: row.academicYear.id,
          name: row.academicYear.name,
          startDate: formatDateOnly(row.academicYear.startDate),
          endDate: formatDateOnly(row.academicYear.endDate),
        }
      : null,
    section: row.section
      ? {
          id: row.section.id,
          sectionName: row.section.sectionName,
          grade: row.section.grade
            ? {
                id: row.section.grade.id,
                gradeName: row.section.grade.gradeName,
                courseId: row.section.grade.courseId,
              }
            : null,
        }
      : null,
    subject: row.subject
      ? { id: row.subject.id, subjectName: row.subject.subjectName }
      : null,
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
    ackStats: ackStats || null,
    myAck: myAck || null,
  };
}

const entryInclude = {
  academicYear: { select: { id: true, name: true, startDate: true, endDate: true } },
  section: {
    include: {
      grade: { select: { id: true, gradeName: true, courseId: true } },
    },
  },
  subject: { select: { id: true, subjectName: true } },
  units: {
    include: {
      unit: { select: { id: true, title: true } },
    },
  },
  topics: {
    include: {
      topic: {
        select: {
          id: true,
          title: true,
          unitId: true,
          unit: { select: { id: true, title: true } },
        },
      },
    },
  },
};

class DiaryService {
  async replaceSyllabusLinks(tenantId, entryId, unitIds, topicIds) {
    await prisma.$transaction([
      prisma.diaryEntryUnit.deleteMany({ where: { tenantId, entryId } }),
      prisma.diaryEntryTopic.deleteMany({ where: { tenantId, entryId } }),
      ...(unitIds.length
        ? [
            prisma.diaryEntryUnit.createMany({
              data: unitIds.map((unitId) => ({ tenantId, entryId, unitId })),
            }),
          ]
        : []),
      ...(topicIds.length
        ? [
            prisma.diaryEntryTopic.createMany({
              data: topicIds.map((topicId) => ({ tenantId, entryId, topicId })),
            }),
          ]
        : []),
    ]);
  }

  async resolveSyllabusLinks(tenantId, { academicYearId, sectionId, subjectId, unitIds, topicIds }) {
    const hasUnits = Array.isArray(unitIds);
    const hasTopics = Array.isArray(topicIds);
    if (!hasUnits && !hasTopics) return null;
    if (!subjectId) {
      if ((unitIds && unitIds.length) || (topicIds && topicIds.length)) {
        throw new Error("Pick a subject before linking syllabus chapters or topics.");
      }
      return { unitIds: [], topicIds: [] };
    }
    return MilestonesService.validateLinks(tenantId, {
      academicYearId,
      sectionId,
      subjectId,
      unitIds: hasUnits ? unitIds : [],
      topicIds: hasTopics ? topicIds : [],
    });
  }

  async getRosterCount(tenantId, sectionId, academicYearId) {
    return prisma.studentEnrollment.count({
      where: {
        tenantId,
        sectionId,
        academicYearId,
        status: "active",
      },
    });
  }

  async getAckStatsForEntries(tenantId, entryIds, rosterByEntry = {}) {
    if (!entryIds.length) return {};
    const rows = await prisma.diaryAcknowledgment.groupBy({
      by: ["entryId"],
      where: { tenantId, entryId: { in: entryIds } },
      _count: { _all: true },
    });
    const seenRows = await prisma.diaryAcknowledgment.groupBy({
      by: ["entryId"],
      where: {
        tenantId,
        entryId: { in: entryIds },
        seenAt: { not: null },
      },
      _count: { _all: true },
    });
    const doneRows = await prisma.diaryAcknowledgment.groupBy({
      by: ["entryId"],
      where: {
        tenantId,
        entryId: { in: entryIds },
        doneAt: { not: null },
      },
      _count: { _all: true },
    });

    const seenMap = Object.fromEntries(seenRows.map((r) => [r.entryId, r._count._all]));
    const doneMap = Object.fromEntries(doneRows.map((r) => [r.entryId, r._count._all]));

    const out = {};
    for (const id of entryIds) {
      out[id] = {
        seen: seenMap[id] || 0,
        done: doneMap[id] || 0,
        roster: rosterByEntry[id] ?? 0,
      };
    }
    return out;
  }

  async assertCanWriteEntry(tenantId, userId, { sectionId, subjectId, academicYearId }) {
    // Admins with diary:write pass Guard. A Teacher row is also created for
    // office staff (ensureEmployeeForUser) — only real teachers are scoped
    // to assignments. Section in-charge may write subject and class notes.
    const teacher = await prisma.teacher.findFirst({
      where: { userId, tenantId },
      select: { id: true, employeeType: true },
    });
    if (!teacher) return true;
    if (teacher.employeeType && teacher.employeeType !== "teacher") return true;

    const section = await prisma.section.findFirst({
      where: { id: sectionId, tenantId },
      select: { sectionInChargeId: true },
    });
    if (section?.sectionInChargeId === teacher.id) return true;

    if (subjectId) {
      const ss = await prisma.sectionSubject.findFirst({
        where: { tenantId, sectionId, subjectId },
        select: { id: true },
      });
      if (!ss) throw new Error("Subject is not assigned to this section.");
      const assignment = await prisma.teacherAssignment.findFirst({
        where: {
          tenantId,
          teacherId: teacher.id,
          academicYearId,
          sectionSubjectId: ss.id,
        },
        select: { id: true },
      });
      if (!assignment) {
        throw new Error("You are not assigned to this section-subject for the academic year.");
      }
      return true;
    }

    const anyAssignment = await prisma.teacherAssignment.findFirst({
      where: {
        tenantId,
        teacherId: teacher.id,
        academicYearId,
        sectionSubject: { sectionId },
      },
      select: { id: true },
    });
    if (!anyAssignment) {
      throw new Error("You are not assigned to this section for class-level diary notes.");
    }
    return true;
  }

  async listEntries(tenantId, filters = {}, userId = null) {
    const where = { tenantId };
    if (filters.academicYearId) where.academicYearId = filters.academicYearId;
    if (filters.sectionId) where.sectionId = filters.sectionId;
    if (filters.subjectId === "null" || filters.subjectId === "__none") {
      where.subjectId = null;
    } else if (filters.subjectId) {
      where.subjectId = filters.subjectId;
    }
    if (filters.type) where.type = filters.type;
    if (filters.status) where.status = filters.status;

    const entryDate = parseDateOnly(filters.entryDate || filters.date);
    if (entryDate) where.entryDate = entryDate;

    if (filters.fromDate || filters.toDate) {
      where.entryDate = where.entryDate || {};
      if (filters.fromDate) {
        const f = parseDateOnly(filters.fromDate);
        if (f) where.entryDate = { ...(typeof where.entryDate === "object" ? where.entryDate : {}), gte: f };
      }
      if (filters.toDate) {
        const t = parseDateOnly(filters.toDate);
        if (t) where.entryDate = { ...(typeof where.entryDate === "object" && !(where.entryDate instanceof Date) ? where.entryDate : {}), lte: t };
      }
    }

    if (filters.gradeId || filters.courseId) {
      where.section = {};
      if (filters.gradeId) where.section.gradeId = filters.gradeId;
      if (filters.courseId) where.section.grade = { courseId: filters.courseId };
    }

    const rows = await prisma.diaryEntry.findMany({
      where,
      include: entryInclude,
      orderBy: [{ entryDate: "desc" }, { updatedAt: "desc" }],
      take: Math.min(Number(filters.limit) || 200, 500),
    });

    // Roster per section+AY for ack stats
    const rosterCache = new Map();
    const rosterByEntry = {};
    for (const r of rows) {
      if (r.status !== "published") {
        rosterByEntry[r.id] = 0;
        continue;
      }
      const key = `${r.sectionId}:${r.academicYearId}`;
      if (!rosterCache.has(key)) {
        rosterCache.set(
          key,
          await this.getRosterCount(tenantId, r.sectionId, r.academicYearId)
        );
      }
      rosterByEntry[r.id] = rosterCache.get(key);
    }

    const stats = await this.getAckStatsForEntries(
      tenantId,
      rows.filter((r) => r.status === "published").map((r) => r.id),
      rosterByEntry
    );

    return rows.map((r) =>
      mapEntry(r, {
        ackStats:
          r.status === "published"
            ? stats[r.id] || { seen: 0, done: 0, roster: rosterByEntry[r.id] || 0 }
            : null,
      })
    );
  }

  async getEntry(id, tenantId) {
    const row = await prisma.diaryEntry.findFirst({
      where: { id, tenantId },
      include: entryInclude,
    });
    if (!row) return null;
    let ackStats = null;
    if (row.status === "published") {
      const roster = await this.getRosterCount(tenantId, row.sectionId, row.academicYearId);
      const stats = await this.getAckStatsForEntries(tenantId, [row.id], { [row.id]: roster });
      ackStats = stats[row.id];
    }
    return mapEntry(row, { ackStats });
  }

  async createEntry(data, tenantId, userId) {
    const academicYearId = data?.academicYearId;
    const sectionId = data?.sectionId;
    const entryDate = parseDateOnly(data?.entryDate || data?.date);
    const type = data?.type;
    const title = normalizeText(data?.title);
    const body = data?.body != null ? String(data.body).trim() : null;
    const subjectId = data?.subjectId || null;
    let status = data?.status || "draft";
    if (!ENTRY_STATUSES.has(status)) status = "draft";
    if (!academicYearId) throw new Error("academicYearId is required.");
    if (!sectionId) throw new Error("sectionId is required.");
    if (!entryDate) throw new Error("entryDate is required (YYYY-MM-DD).");
    if (!ENTRY_TYPES.has(type)) throw new Error("type must be homework|classwork|remark|general.");
    if (!title) throw new Error("title is required.");

    const [ay, section] = await Promise.all([
      prisma.academicYear.findFirst({
        where: { id: academicYearId, tenantId },
        select: { id: true, startDate: true, endDate: true },
      }),
      prisma.section.findFirst({ where: { id: sectionId, tenantId }, select: { id: true } }),
    ]);
    if (!ay) throw new Error("Academic year not found.");
    if (ay.startDate && entryDate < parseDateOnly(ay.startDate)) {
      throw new Error("Diary date must fall inside the selected academic year.");
    }
    if (ay.endDate && entryDate > parseDateOnly(ay.endDate)) {
      throw new Error("Diary date must fall inside the selected academic year.");
    }
    if (!section) throw new Error("Section not found.");
    if (subjectId) {
      const sub = await prisma.subject.findFirst({ where: { id: subjectId, tenantId }, select: { id: true } });
      if (!sub) throw new Error("Subject not found.");
      const ss = await prisma.sectionSubject.findFirst({
        where: { tenantId, sectionId, subjectId },
        select: { id: true },
      });
      if (!ss) throw new Error("Subject is not assigned to this section.");
    }

    await this.assertCanWriteEntry(tenantId, userId, { sectionId, subjectId, academicYearId });

    const links = await this.resolveSyllabusLinks(tenantId, {
      academicYearId,
      sectionId,
      subjectId,
      unitIds: data?.unitIds,
      topicIds: data?.topicIds,
    });

    const created = await prisma.diaryEntry.create({
      data: {
        tenantId,
        academicYearId,
        sectionId,
        subjectId,
        entryDate,
        type,
        title,
        body,
        status,
        publishedAt: status === "published" ? new Date() : null,
        createdById: userId || null,
        updatedById: userId || null,
      },
      include: entryInclude,
    });

    if (links) {
      await this.replaceSyllabusLinks(tenantId, created.id, links.unitIds, links.topicIds);
      return this.getEntry(created.id, tenantId);
    }

    return mapEntry(created, {
      ackStats:
        created.status === "published"
          ? {
              seen: 0,
              done: 0,
              roster: await this.getRosterCount(tenantId, sectionId, academicYearId),
            }
          : null,
    });
  }

  async updateEntry(id, data, tenantId, userId) {
    const existing = await prisma.diaryEntry.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return null;

    await this.assertCanWriteEntry(tenantId, userId, {
      sectionId: data?.sectionId || existing.sectionId,
      subjectId: data?.subjectId !== undefined ? data.subjectId || null : existing.subjectId,
      academicYearId: data?.academicYearId || existing.academicYearId,
    });

    const patch = { updatedById: userId || null };
    if (data.title !== undefined) {
      const title = normalizeText(data.title);
      if (!title) throw new Error("title cannot be empty.");
      patch.title = title;
    }
    if (data.body !== undefined) patch.body = data.body == null ? null : String(data.body).trim();
    if (data.type !== undefined) {
      if (!ENTRY_TYPES.has(data.type)) throw new Error("Invalid type.");
      patch.type = data.type;
    }
    if (data.entryDate !== undefined || data.date !== undefined) {
      const d = parseDateOnly(data.entryDate || data.date);
      if (!d) throw new Error("Invalid entryDate.");
      const ayId = data.academicYearId || existing.academicYearId;
      const ay = await prisma.academicYear.findFirst({
        where: { id: ayId, tenantId },
        select: { startDate: true, endDate: true },
      });
      if (ay?.startDate && d < parseDateOnly(ay.startDate)) {
        throw new Error("Diary date must fall inside the selected academic year.");
      }
      if (ay?.endDate && d > parseDateOnly(ay.endDate)) {
        throw new Error("Diary date must fall inside the selected academic year.");
      }
      patch.entryDate = d;
    }
    if (data.subjectId !== undefined) {
      patch.subjectId = data.subjectId || null;
      if (patch.subjectId) {
        const ss = await prisma.sectionSubject.findFirst({
          where: {
            tenantId,
            sectionId: existing.sectionId,
            subjectId: patch.subjectId,
          },
          select: { id: true },
        });
        if (!ss) throw new Error("Subject is not assigned to this section.");
      }
    }
    if (data.status !== undefined) {
      if (!ENTRY_STATUSES.has(data.status)) throw new Error("Invalid status.");
      patch.status = data.status;
      if (data.status === "published" && existing.status !== "published") {
        patch.publishedAt = new Date();
      }
      if (data.status === "draft") {
        patch.publishedAt = null;
      }
    }

    const nextSubjectId =
      data.subjectId !== undefined ? data.subjectId || null : existing.subjectId;
    const nextAy = data.academicYearId || existing.academicYearId;
    const nextSection = data.sectionId || existing.sectionId;
    const wantsLinkUpdate = data.unitIds !== undefined || data.topicIds !== undefined;
    let links = null;
    if (wantsLinkUpdate) {
      links = await this.resolveSyllabusLinks(tenantId, {
        academicYearId: nextAy,
        sectionId: nextSection,
        subjectId: nextSubjectId,
        unitIds: data.unitIds !== undefined ? data.unitIds : undefined,
        topicIds: data.topicIds !== undefined ? data.topicIds : undefined,
      });
    } else if (data.subjectId !== undefined && !nextSubjectId) {
      links = { unitIds: [], topicIds: [] };
    }

    const updated = await prisma.diaryEntry.update({
      where: { id },
      data: patch,
      include: entryInclude,
    });

    if (links) {
      await this.replaceSyllabusLinks(tenantId, updated.id, links.unitIds, links.topicIds);
    }

    return this.getEntry(updated.id, tenantId);
  }

  async deleteEntry(id, tenantId, userId) {
    const existing = await prisma.diaryEntry.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return false;
    await this.assertCanWriteEntry(tenantId, userId, {
      sectionId: existing.sectionId,
      subjectId: existing.subjectId,
      academicYearId: existing.academicYearId,
    });
    await prisma.diaryEntry.delete({ where: { id } });
    return true;
  }

  async getParentDiary(userId, tenantId, { enrollmentId, fromDate, toDate, type } = {}) {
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
                    academicYear: { select: { id: true, name: true } },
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
        academicYearName: en.academicYear?.name || null,
      }));
    });

    let targets = children;
    if (enrollmentId) {
      targets = children.filter((c) => c.enrollmentId === enrollmentId);
      if (!targets.length) throw new Error("Enrollment not found for this parent.");
    }

    const result = [];
    for (const child of targets) {
      const where = {
        tenantId,
        sectionId: child.sectionId,
        academicYearId: child.academicYearId,
        status: "published",
      };
      if (type && ENTRY_TYPES.has(type)) where.type = type;
      const from = parseDateOnly(fromDate);
      const to = parseDateOnly(toDate);
      if (from || to) {
        where.entryDate = {};
        if (from) where.entryDate.gte = from;
        if (to) where.entryDate.lte = to;
      }

      const rows = await prisma.diaryEntry.findMany({
        where,
        include: entryInclude,
        orderBy: [{ entryDate: "desc" }, { updatedAt: "desc" }],
        take: 100,
      });

      const entryIds = rows.map((r) => r.id);
      const myAcks = entryIds.length
        ? await prisma.diaryAcknowledgment.findMany({
            where: {
              tenantId,
              entryId: { in: entryIds },
              enrollmentId: child.enrollmentId,
            },
          })
        : [];
      const ackByEntry = Object.fromEntries(myAcks.map((a) => [a.entryId, a]));

      result.push({
        ...child,
        entries: rows.map((r) => {
          const a = ackByEntry[r.id];
          return mapEntry(r, {
            myAck: {
              seen: !!a?.seenAt,
              done: !!a?.doneAt,
              seenAt: a?.seenAt || null,
              doneAt: a?.doneAt || null,
            },
          });
        }),
      });
    }
    return result;
  }

  async parentAcknowledge(userId, tenantId, entryId, { seen, done } = {}) {
    const parent = await prisma.parent.findFirst({
      where: { userId, tenantId },
      select: { id: true },
    });
    if (!parent) throw new Error("Parent profile not found.");

    const entry = await prisma.diaryEntry.findFirst({
      where: { id: entryId, tenantId, status: "published" },
    });
    if (!entry) throw new Error("Published diary entry not found.");

    // Resolve enrollment for parent's child in this section+AY
    const enrollment = await prisma.studentEnrollment.findFirst({
      where: {
        tenantId,
        sectionId: entry.sectionId,
        academicYearId: entry.academicYearId,
        status: "active",
        student: {
          parents: {
            some: { parentId: parent.id },
          },
        },
      },
      select: { id: true },
    });
    if (!enrollment) {
      throw new Error("No linked child enrollment for this diary entry.");
    }

    const existing = await prisma.diaryAcknowledgment.findFirst({
      where: {
        tenantId,
        entryId,
        enrollmentId: enrollment.id,
      },
    });

    const now = new Date();
    let seenAt = existing?.seenAt || null;
    let doneAt = existing?.doneAt || null;

    // done implies seen
    if (done === true) {
      doneAt = doneAt || now;
      seenAt = seenAt || now;
    } else if (seen === true) {
      seenAt = seenAt || now;
    }

    // optional un-done / un-seen not supported in v1 (only progressive)
    if (done === false && existing?.doneAt) {
      // ignore un-done for simplicity
    }

    if (!seenAt && !doneAt && seen !== true && done !== true) {
      throw new Error("Provide seen: true and/or done: true.");
    }

    const row = existing
      ? await prisma.diaryAcknowledgment.update({
          where: { id: existing.id },
          data: { seenAt, doneAt, parentUserId: userId },
        })
      : await prisma.diaryAcknowledgment.create({
          data: {
            tenantId,
            entryId,
            enrollmentId: enrollment.id,
            parentUserId: userId,
            seenAt,
            doneAt,
          },
        });

    return {
      entryId,
      enrollmentId: enrollment.id,
      seen: !!row.seenAt,
      done: !!row.doneAt,
      seenAt: row.seenAt,
      doneAt: row.doneAt,
    };
  }
}

export default new DiaryService();
