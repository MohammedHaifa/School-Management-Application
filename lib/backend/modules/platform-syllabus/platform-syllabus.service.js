import { prisma } from "../../lib/prisma.js";
import * as XLSX from "xlsx";
import { isPublishedTextbook, liveTextbookChapters } from "../learn/published-textbooks.js";

function normalizeLabel(label) {
  return String(label || "")
    .trim()
    .replace(/\s+/g, " ");
}

function normalizeKey(label) {
  return normalizeLabel(label).toLowerCase();
}

const gradeInclude = {
  subjects: {
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      units: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        include: {
          topics: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
        },
      },
    },
  },
};

function mapTopic(t) {
  return {
    id: t.id,
    unitId: t.unitId,
    title: t.title,
    sortOrder: t.sortOrder,
  };
}

function mapUnit(u) {
  return {
    id: u.id,
    subjectId: u.subjectId,
    title: u.title,
    sortOrder: u.sortOrder,
    topics: (u.topics || []).map(mapTopic),
    topicCount: (u.topics || []).length,
  };
}

function mapSubject(s, { includeUnits = false } = {}) {
  const units = s.units || [];
  const topicCount = units.reduce((n, u) => n + (u.topics?.length || 0), 0);
  return {
    id: s.id,
    gradeId: s.gradeId,
    name: s.name,
    sortOrder: s.sortOrder,
    unitCount: units.length,
    topicCount,
    ...(includeUnits ? { units: units.map(mapUnit) } : {}),
  };
}

function mapGrade(g, { includeSubjects = false, includeUnits = false } = {}) {
  const subjects = g.subjects || [];
  return {
    id: g.id,
    syllabusId: g.syllabusId,
    name: g.name,
    sortOrder: g.sortOrder,
    subjectCount: subjects.length,
    topicCount: subjects.reduce(
      (n, s) => n + (s.units || []).reduce((m, u) => m + (u.topics?.length || 0), 0),
      0
    ),
    ...(includeSubjects
      ? { subjects: subjects.map((s) => mapSubject(s, { includeUnits })) }
      : {}),
  };
}

function mapSyllabus(row, { includeGrades = false } = {}) {
  const grades = row.grades || [];
  const subjectCount = grades.reduce((n, g) => n + (g.subjects?.length || 0), 0);
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    gradeCount: grades.length,
    subjectCount,
    grades: includeGrades ? grades.map((g) => mapGrade(g, { includeSubjects: true })) : undefined,
  };
}

class PlatformSyllabusService {
  async listSyllabi() {
    const rows = await prisma.platformSyllabus.findMany({
      orderBy: { name: "asc" },
      include: {
        grades: {
          include: {
            subjects: { select: { id: true } },
          },
        },
      },
    });
    return rows.map((r) => mapSyllabus(r));
  }

  async getSyllabus(id) {
    const row = await prisma.platformSyllabus.findUnique({
      where: { id },
      include: {
        grades: {
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          include: {
            subjects: {
              include: {
                units: { include: { topics: true } },
              },
            },
          },
        },
      },
    });
    return row ? mapSyllabus(row, { includeGrades: true }) : null;
  }

  async createSyllabus(data) {
    const name = normalizeLabel(data?.name);
    if (!name) throw new Error("Name is required.");
    const status = data?.status === "published" ? "published" : "draft";
    try {
      return await prisma.platformSyllabus.create({
        data: {
          name,
          description: data?.description ? normalizeLabel(data.description) : null,
          status,
        },
      }).then((row) => mapSyllabus({ ...row, grades: [] }));
    } catch (error) {
      if (error?.code === "P2002") throw new Error("A syllabus with this name already exists.");
      throw error;
    }
  }

  async updateSyllabus(id, data) {
    const existing = await prisma.platformSyllabus.findUnique({ where: { id } });
    if (!existing) throw new Error("Syllabus not found.");
    const patch = {};
    if (data?.name !== undefined) {
      const name = normalizeLabel(data.name);
      if (!name) throw new Error("Name is required.");
      patch.name = name;
    }
    if (data?.description !== undefined) {
      patch.description = data.description ? normalizeLabel(data.description) : null;
    }
    if (data?.status !== undefined) {
      if (data.status !== "draft" && data.status !== "published") {
        throw new Error("Status must be draft or published.");
      }
      patch.status = data.status;
    }
    const row = await prisma.platformSyllabus.update({ where: { id }, data: patch });
    return this.getSyllabus(row.id);
  }

  async deleteSyllabus(id) {
    await prisma.platformSyllabus.delete({ where: { id } });
    return { id };
  }

  async createGrade(syllabusId, data) {
    const name = normalizeLabel(data?.name);
    if (!name) throw new Error("Grade name is required.");
    const syllabus = await prisma.platformSyllabus.findUnique({ where: { id: syllabusId } });
    if (!syllabus) throw new Error("Syllabus not found.");
    const max = await prisma.platformSyllabusGrade.aggregate({
      where: { syllabusId },
      _max: { sortOrder: true },
    });
    try {
      const row = await prisma.platformSyllabusGrade.create({
        data: {
          syllabusId,
          name,
          sortOrder: data?.sortOrder ?? (max._max.sortOrder ?? -1) + 1,
        },
        include: gradeInclude,
      });
      return mapGrade(row, { includeSubjects: true });
    } catch (error) {
      if (error?.code === "P2002") throw new Error("This grade already exists on the syllabus.");
      throw error;
    }
  }

  async updateGrade(gradeId, data) {
    const existing = await prisma.platformSyllabusGrade.findUnique({ where: { id: gradeId } });
    if (!existing) throw new Error("Grade not found.");
    const patch = {};
    if (data?.name !== undefined) {
      const name = normalizeLabel(data.name);
      if (!name) throw new Error("Grade name is required.");
      patch.name = name;
    }
    if (data?.sortOrder !== undefined) patch.sortOrder = Number(data.sortOrder) || 0;
    const row = await prisma.platformSyllabusGrade.update({
      where: { id: gradeId },
      data: patch,
      include: gradeInclude,
    });
    return mapGrade(row, { includeSubjects: true });
  }

  async deleteGrade(gradeId) {
    await prisma.platformSyllabusGrade.delete({ where: { id: gradeId } });
    return { id: gradeId };
  }

  async getGrade(gradeId) {
    const row = await prisma.platformSyllabusGrade.findUnique({
      where: { id: gradeId },
      include: {
        syllabus: { select: { id: true, name: true, status: true } },
        ...gradeInclude,
      },
    });
    if (!row) return null;
    return {
      ...mapGrade(row, { includeSubjects: true, includeUnits: true }),
      syllabus: row.syllabus,
    };
  }

  async createSubject(gradeId, data) {
    const name = normalizeLabel(data?.name);
    if (!name) throw new Error("Subject name is required.");
    const grade = await prisma.platformSyllabusGrade.findUnique({ where: { id: gradeId } });
    if (!grade) throw new Error("Grade not found.");
    const max = await prisma.platformSyllabusSubject.aggregate({
      where: { gradeId },
      _max: { sortOrder: true },
    });
    try {
      const row = await prisma.platformSyllabusSubject.create({
        data: {
          gradeId,
          name,
          sortOrder: data?.sortOrder ?? (max._max.sortOrder ?? -1) + 1,
        },
        include: { units: { include: { topics: true } } },
      });
      return mapSubject(row, { includeUnits: true });
    } catch (error) {
      if (error?.code === "P2002") throw new Error("This subject already exists on the grade.");
      throw error;
    }
  }

  async updateSubject(subjectId, data) {
    const existing = await prisma.platformSyllabusSubject.findUnique({ where: { id: subjectId } });
    if (!existing) throw new Error("Subject not found.");
    const patch = {};
    if (data?.name !== undefined) {
      const name = normalizeLabel(data.name);
      if (!name) throw new Error("Subject name is required.");
      patch.name = name;
    }
    if (data?.sortOrder !== undefined) patch.sortOrder = Number(data.sortOrder) || 0;
    const row = await prisma.platformSyllabusSubject.update({
      where: { id: subjectId },
      data: patch,
      include: { units: { include: { topics: true } } },
    });
    return mapSubject(row, { includeUnits: true });
  }

  async deleteSubject(subjectId) {
    await prisma.platformSyllabusSubject.delete({ where: { id: subjectId } });
    return { id: subjectId };
  }

  async getSubject(subjectId) {
    const row = await prisma.platformSyllabusSubject.findUnique({
      where: { id: subjectId },
      include: {
        grade: {
          include: { syllabus: { select: { id: true, name: true, status: true } } },
        },
        units: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          include: {
            topics: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
          },
        },
      },
    });
    if (!row) return null;
    return {
      ...mapSubject(row, { includeUnits: true }),
      grade: {
        id: row.grade.id,
        name: row.grade.name,
        syllabusId: row.grade.syllabusId,
        syllabus: row.grade.syllabus,
      },
    };
  }

  async createUnit(subjectId, data) {
    const title = normalizeLabel(data?.title);
    if (!title) throw new Error("Unit title is required.");
    const subject = await prisma.platformSyllabusSubject.findUnique({ where: { id: subjectId } });
    if (!subject) throw new Error("Subject not found.");
    const max = await prisma.platformSyllabusUnit.aggregate({
      where: { subjectId },
      _max: { sortOrder: true },
    });
    const row = await prisma.platformSyllabusUnit.create({
      data: {
        subjectId,
        title,
        sortOrder: data?.sortOrder ?? (max._max.sortOrder ?? -1) + 1,
      },
      include: { topics: true },
    });
    return mapUnit(row);
  }

  async updateUnit(unitId, data) {
    const existing = await prisma.platformSyllabusUnit.findUnique({ where: { id: unitId } });
    if (!existing) throw new Error("Unit not found.");
    const patch = {};
    if (data?.title !== undefined) {
      const title = normalizeLabel(data.title);
      if (!title) throw new Error("Unit title is required.");
      patch.title = title;
    }
    if (data?.sortOrder !== undefined) patch.sortOrder = Number(data.sortOrder) || 0;
    const row = await prisma.platformSyllabusUnit.update({
      where: { id: unitId },
      data: patch,
      include: { topics: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } },
    });
    return mapUnit(row);
  }

  async deleteUnit(unitId) {
    await prisma.platformSyllabusUnit.delete({ where: { id: unitId } });
    return { id: unitId };
  }

  async createTopic(unitId, data) {
    const title = normalizeLabel(data?.title);
    if (!title) throw new Error("Topic title is required.");
    const unit = await prisma.platformSyllabusUnit.findUnique({ where: { id: unitId } });
    if (!unit) throw new Error("Unit not found.");
    const max = await prisma.platformSyllabusTopic.aggregate({
      where: { unitId },
      _max: { sortOrder: true },
    });
    const row = await prisma.platformSyllabusTopic.create({
      data: {
        unitId,
        title,
        sortOrder: data?.sortOrder ?? (max._max.sortOrder ?? -1) + 1,
      },
    });
    return mapTopic(row);
  }

  async updateTopic(topicId, data) {
    const existing = await prisma.platformSyllabusTopic.findUnique({ where: { id: topicId } });
    if (!existing) throw new Error("Topic not found.");
    const patch = {};
    if (data?.title !== undefined) {
      const title = normalizeLabel(data.title);
      if (!title) throw new Error("Topic title is required.");
      patch.title = title;
    }
    if (data?.sortOrder !== undefined) patch.sortOrder = Number(data.sortOrder) || 0;
    const row = await prisma.platformSyllabusTopic.update({
      where: { id: topicId },
      data: patch,
    });
    return mapTopic(row);
  }

  async deleteTopic(topicId) {
    await prisma.platformSyllabusTopic.delete({ where: { id: topicId } });
    return { id: topicId };
  }

  buildGradeTemplateBuffer() {
    const rows = [
      { subject: "Science", unit: "Chemical Reactions and Equations", topic: "Types of chemical reactions" },
      { subject: "Science", unit: "Chemical Reactions and Equations", topic: "Effects of oxidation" },
      { subject: "Mathematics", unit: "Real Numbers", topic: "Euclid’s division lemma" },
    ];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows, { header: ["subject", "unit", "topic"] });
    XLSX.utils.book_append_sheet(wb, ws, "Grade");
    return XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  }

  async exportGradeBuffer(gradeId) {
    const grade = await prisma.platformSyllabusGrade.findUnique({
      where: { id: gradeId },
      include: gradeInclude,
    });
    if (!grade) throw new Error("Grade not found.");

    const rows = [];
    for (const subject of grade.subjects || []) {
      if (!subject.units?.length) {
        rows.push({ subject: subject.name, unit: "", topic: "" });
        continue;
      }
      for (const unit of subject.units) {
        if (!unit.topics?.length) {
          rows.push({ subject: subject.name, unit: unit.title, topic: "" });
          continue;
        }
        for (const topic of unit.topics) {
          rows.push({ subject: subject.name, unit: unit.title, topic: topic.title });
        }
      }
    }
    if (!rows.length) {
      rows.push({ subject: "", unit: "", topic: "" });
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows, { header: ["subject", "unit", "topic"] });
    XLSX.utils.book_append_sheet(wb, ws, "Grade");
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    const filename = `${normalizeLabel(grade.name).replace(/\s+/g, "-").toLowerCase() || "grade"}.xlsx`;
    return { buffer, filename };
  }

  async importGradeFromBuffer(gradeId, buffer) {
    const grade = await prisma.platformSyllabusGrade.findUnique({
      where: { id: gradeId },
      include: gradeInclude,
    });
    if (!grade) throw new Error("Grade not found.");

    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) throw new Error("The file has no sheets.");
    const rawRows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: "" });

    const parsed = [];
    rawRows.forEach((row, index) => {
      const subject = normalizeLabel(row.subject ?? row.Subject ?? row.SUBJECT);
      const unit = normalizeLabel(row.unit ?? row.Unit ?? row.UNIT);
      const topic = normalizeLabel(row.topic ?? row.Topic ?? row.TOPIC);
      if (!subject && !unit && !topic) return;
      if (!subject) {
        parsed.push({ row: index + 2, error: "Subject is required.", subject, unit, topic });
        return;
      }
      if (!unit) {
        parsed.push({ row: index + 2, error: "Unit is required.", subject, unit, topic });
        return;
      }
      parsed.push({ row: index + 2, subject, unit, topic });
    });

    const errors = parsed.filter((r) => r.error);
    const valid = parsed.filter((r) => !r.error);
    if (!valid.length) {
      return {
        success: false,
        summary: { totalRows: parsed.length, created: 0, skipped: 0, failed: errors.length || parsed.length },
        errors: errors.length
          ? errors
          : [{ row: 0, error: "No subject / unit / topic rows found. Use columns: subject, unit, topic." }],
      };
    }

    const subjectByKey = new Map(
      (grade.subjects || []).map((s) => [normalizeKey(s.name), s])
    );

    let created = 0;
    let skipped = 0;

    await prisma.$transaction(async (tx) => {
      for (const row of valid) {
        const subjectKey = normalizeKey(row.subject);
        let subject = subjectByKey.get(subjectKey);
        if (!subject) {
          const max = await tx.platformSyllabusSubject.aggregate({
            where: { gradeId },
            _max: { sortOrder: true },
          });
          subject = await tx.platformSyllabusSubject.create({
            data: {
              gradeId,
              name: row.subject,
              sortOrder: (max._max.sortOrder ?? -1) + 1,
            },
            include: { units: { include: { topics: true } } },
          });
          subjectByKey.set(subjectKey, subject);
          created += 1;
        }

        const units = subject.units || [];
        const unitKey = normalizeKey(row.unit);
        let unit = units.find((u) => normalizeKey(u.title) === unitKey);
        if (!unit) {
          const max = await tx.platformSyllabusUnit.aggregate({
            where: { subjectId: subject.id },
            _max: { sortOrder: true },
          });
          unit = await tx.platformSyllabusUnit.create({
            data: {
              subjectId: subject.id,
              title: row.unit,
              sortOrder: (max._max.sortOrder ?? -1) + 1,
            },
            include: { topics: true },
          });
          units.push(unit);
          subject.units = units;
          created += 1;
        }

        if (!row.topic) {
          skipped += 1;
          continue;
        }

        const topicKey = normalizeKey(row.topic);
        const exists = (unit.topics || []).some((t) => normalizeKey(t.title) === topicKey);
        if (exists) {
          skipped += 1;
          continue;
        }
        const max = await tx.platformSyllabusTopic.aggregate({
          where: { unitId: unit.id },
          _max: { sortOrder: true },
        });
        const topic = await tx.platformSyllabusTopic.create({
          data: {
            unitId: unit.id,
            title: row.topic,
            sortOrder: (max._max.sortOrder ?? -1) + 1,
          },
        });
        unit.topics = [...(unit.topics || []), topic];
        created += 1;
      }
    });

    return {
      success: errors.length === 0,
      summary: {
        totalRows: parsed.length,
        created,
        skipped,
        failed: errors.length,
      },
      errors,
    };
  }

  async syncGradeFromTextbooks(gradeId, books) {
    const grade = await prisma.platformSyllabusGrade.findUnique({
      where: { id: gradeId },
      include: {
        syllabus: { select: { id: true, name: true } },
        ...gradeInclude,
      },
    });
    if (!grade) throw new Error("Grade not found.");

    const list = Array.isArray(books) ? books : [];
    let textbooks = 0;
    let subjectsCreated = 0;
    let unitsCreated = 0;
    let subjectsSkipped = 0;
    let unitsSkipped = 0;

    for (const book of list) {
      if (!isPublishedTextbook(book)) continue;
      textbooks += 1;
      const subjectName = normalizeLabel(book.subjectCanon || book.subject);
      if (!subjectName) continue;
      const subjectKey = normalizeKey(subjectName);
      let subject = (grade.subjects || []).find((row) => normalizeKey(row.name) === subjectKey);
      if (!subject) {
        const max = await prisma.platformSyllabusSubject.aggregate({
          where: { gradeId },
          _max: { sortOrder: true },
        });
        subject = await prisma.platformSyllabusSubject.create({
          data: {
            gradeId,
            name: subjectName,
            sortOrder: (max._max.sortOrder ?? -1) + 1,
          },
          include: { units: true },
        });
        grade.subjects = [...(grade.subjects || []), subject];
        subjectsCreated += 1;
      } else {
        subjectsSkipped += 1;
      }

      const chapters = liveTextbookChapters(book)
        .filter((ch) => normalizeLabel(ch.title))
        .sort((a, b) => Number(a.number) - Number(b.number));
      for (const chapter of chapters) {
        const title = normalizeLabel(chapter.title);
        const unitKey = normalizeKey(title);
        const exists = (subject.units || []).some((unit) => normalizeKey(unit.title) === unitKey);
        if (exists) {
          unitsSkipped += 1;
          continue;
        }
        const max = await prisma.platformSyllabusUnit.aggregate({
          where: { subjectId: subject.id },
          _max: { sortOrder: true },
        });
        const unit = await prisma.platformSyllabusUnit.create({
          data: {
            subjectId: subject.id,
            title,
            sortOrder: Number(chapter.number) || (max._max.sortOrder ?? -1) + 1,
          },
        });
        subject.units = [...(subject.units || []), unit];
        unitsCreated += 1;
      }
    }

    return {
      books: textbooks,
      subjectsCreated,
      unitsCreated,
      subjectsSkipped,
      unitsSkipped,
    };
  }
}

export default new PlatformSyllabusService();
