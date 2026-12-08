import { prisma } from "../../lib/prisma.js";

// Map numeric day of week (0=Monday, 1=Tuesday, etc.) to Prisma enum values
const DAY_OF_WEEK_MAP = {
  0: "Monday",
  1: "Tuesday",
  2: "Wednesday",
  3: "Thursday",
  4: "Friday",
  5: "Saturday",
};

// Reverse map: Prisma enum string -> number
const DAY_OF_WEEK_REVERSE_MAP = {
  "Monday": 0,
  "Tuesday": 1,
  "Wednesday": 2,
  "Thursday": 3,
  "Friday": 4,
  "Saturday": 5,
};

function mapDayOfWeekToEnum(value) {
  if (value === undefined || value === null) return undefined;
  // If it's already a valid enum string, return as-is
  if (typeof value === "string" && DAY_OF_WEEK_MAP[value] === undefined && Object.values(DAY_OF_WEEK_MAP).includes(value)) {
    return value;
  }
  // If it's a number (0-5), map to enum string
  return DAY_OF_WEEK_MAP[value] || value;
}

function mapDayOfWeekFromEnum(value) {
  if (!value) return value;
  // If it's a string enum value like "Monday", convert to number 0
  if (typeof value === "string" && DAY_OF_WEEK_REVERSE_MAP[value] !== undefined) {
    return DAY_OF_WEEK_REVERSE_MAP[value];
  }
  return value;
}

function mapEntryIn(data = {}, tenantId) {
  const out = { tenantId };

  if (data.academicYearId !== undefined) out.academicYearId = data.academicYearId;
  if (data.dayOfWeek !== undefined) out.dayOfWeek = mapDayOfWeekToEnum(data.dayOfWeek);
  if (data.periodId !== undefined) out.periodId = data.periodId;
  if (data.sectionSubjectId !== undefined) out.sectionSubjectId = data.sectionSubjectId;
  if (data.teacherAssignmentId !== undefined) out.teacherAssignmentId = data.teacherAssignmentId;
  if (data.room !== undefined) out.room = data.room || null;

  return out;
}

function mapEntryOut(row) {
  if (!row) return null;

  return {
    id: row.id,
    tenantId: row.tenantId,
    academicYearId: row.academicYearId,
    dayOfWeek: mapDayOfWeekFromEnum(row.dayOfWeek),
    periodId: row.periodId,
    sectionSubjectId: row.sectionSubjectId,
    teacherAssignmentId: row.teacherAssignmentId,
    room: row.room,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    academicYear: row.academicYear
      ? { id: row.academicYear.id, name: row.academicYear.name }
      : null,
    period: row.period
      ? { id: row.period.id, name: row.period.name, startTime: row.period.startTime, endTime: row.period.endTime, sortOrder: row.period.sortOrder }
      : null,
    sectionSubject: row.sectionSubject
      ? {
          id: row.sectionSubject.id,
          section: row.sectionSubject.section
            ? { id: row.sectionSubject.section.id, sectionName: row.sectionSubject.section.sectionName, grade: row.sectionSubject.section.grade ?? null }
            : null,
          subject: row.sectionSubject.subject
            ? { id: row.sectionSubject.subject.id, subjectName: row.sectionSubject.subject.subjectName }
            : null,
        }
      : null,
    teacherAssignment: row.teacherAssignment
      ? {
          id: row.teacherAssignment.id,
          teacher: row.teacherAssignment.teacher
            ? { id: row.teacherAssignment.teacher.id, fullName: row.teacherAssignment.teacher.fullName }
            : null,
        }
      : null,
  };
}

class TimetableEntryService {
  async #validateConflicts(data, tenantId, excludeEntryId = null, options = {}) {
    const { academicYearId, dayOfWeek, periodId, teacherAssignmentId, room } = data;
    if (!academicYearId || dayOfWeek === undefined || dayOfWeek === null || !periodId) return;

    // Build base where clause for conflict checks (exclude self when updating)
    const baseWhere = {
      tenantId,
      academicYearId,
      dayOfWeek: mapDayOfWeekToEnum(dayOfWeek),
      periodId,
    };
    if (excludeEntryId) {
      baseWhere.id = { not: excludeEntryId };
    }

    // 1. Teacher availability check
    if (teacherAssignmentId) {
      // Fetch the teacher assignment to get teacherId
      const assignment = await prisma.teacherAssignment.findFirst({
        where: { id: teacherAssignmentId, tenantId },
        select: { teacherId: true },
      });
      if (!assignment) {
        throw new Error("Teacher assignment not found.");
      }

      // Fetch the period to get startTime/endTime
      const period = await prisma.timetablePeriod.findFirst({
        where: { id: periodId, tenantId },
        select: { startTime: true, endTime: true },
      });
      if (!period) {
        throw new Error("Timetable period not found.");
      }

      // Explicit Copy from Monday should not require availability on the target day.
      if (!options.skipAvailability) {
        const availableSlot = await prisma.teacherAvailability.findFirst({
          where: {
            tenantId,
            teacherId: assignment.teacherId,
            dayOfWeek: mapDayOfWeekToEnum(dayOfWeek),
            startTime: { lte: period.startTime },
            endTime: { gte: period.endTime },
            isAvailable: true,
          },
        });
        if (!availableSlot) {
          throw new Error(
            "Teacher is not available during this time slot. Please check the teacher's availability schedule."
          );
        }
      }

      // 2. Teacher double-booking check
      const conflictingTeacherEntry = await prisma.timetableEntry.findFirst({
        where: {
          ...baseWhere,
          teacherAssignment: {
            teacherId: assignment.teacherId,
          },
        },
        include: {
          sectionSubject: {
            select: {
              section: { select: { sectionName: true } },
            },
          },
        },
      });
      if (conflictingTeacherEntry) {
        const sectionName = conflictingTeacherEntry.sectionSubject?.section?.sectionName || "another section";
        throw new Error(
          `Teacher is already assigned to ${sectionName} during this period.`
        );
      }
    }

    // 3. Room conflict check
    if (room) {
      const conflictingRoomEntry = await prisma.timetableEntry.findFirst({
        where: {
          ...baseWhere,
          room,
        },
        include: {
          sectionSubject: {
            select: {
              section: { select: { sectionName: true } },
            },
          },
        },
      });
      if (conflictingRoomEntry) {
        const sectionName = conflictingRoomEntry.sectionSubject?.section?.sectionName || "another section";
        throw new Error(
          `Room "${room}" is already booked for ${sectionName} during this period.`
        );
      }
    }
  }

  async create(data, tenantId, options = {}) {
    if (!data?.academicYearId) throw new Error("Academic year is required.");
    if (data?.dayOfWeek === undefined || data?.dayOfWeek === null) throw new Error("Day of week is required.");
    if (!data?.periodId) throw new Error("Period is required.");
    if (!data?.sectionSubjectId) throw new Error("Section subject is required.");

    const toCreate = mapEntryIn(data, tenantId);

    // Check for duplicate entry (same year, day, period, section-subject)
    const existing = await prisma.timetableEntry.findFirst({
      where: {
        tenantId,
        academicYearId: toCreate.academicYearId,
        dayOfWeek: toCreate.dayOfWeek,
        periodId: toCreate.periodId,
        sectionSubjectId: toCreate.sectionSubjectId,
      },
    });
    if (existing) {
      throw new Error("A timetable entry already exists for this period, day, and section.");
    }

    // Validate conflicts (teacher availability, teacher double-booking, room conflict)
    await this.#validateConflicts(toCreate, tenantId, null, options);

    const created = await prisma.timetableEntry.create({
      data: toCreate,
      include: {
        academicYear: { select: { id: true, name: true } },
        period: { select: { id: true, name: true, startTime: true, endTime: true, sortOrder: true } },
        sectionSubject: {
          select: {
            id: true,
            section: { select: { id: true, sectionName: true, grade: { select: { gradeName: true } } } },
            subject: { select: { id: true, subjectName: true } },
          },
        },
        teacherAssignment: {
          select: {
            id: true,
            teacher: { select: { id: true, fullName: true } },
          },
        },
      },
    });

    return mapEntryOut(created);
  }

  async getById(id, tenantId) {
    const row = await prisma.timetableEntry.findFirst({
      where: { id, tenantId },
      include: {
        academicYear: { select: { id: true, name: true } },
        period: { select: { id: true, name: true, startTime: true, endTime: true, sortOrder: true } },
        sectionSubject: {
          select: {
            id: true,
            section: { select: { id: true, sectionName: true, grade: { select: { gradeName: true } } } },
            subject: { select: { id: true, subjectName: true } },
          },
        },
        teacherAssignment: {
          select: {
            id: true,
            teacher: { select: { id: true, fullName: true } },
          },
        },
      },
    });
    return mapEntryOut(row);
  }

  async getAll(tenantId, filters = {}) {
    const where = { tenantId };

    if (filters.academicYearId) where.academicYearId = filters.academicYearId;
    if (filters.sectionSubjectId) where.sectionSubjectId = filters.sectionSubjectId;
    if (filters.periodId) where.periodId = filters.periodId;
    if (filters.dayOfWeek) where.dayOfWeek = mapDayOfWeekToEnum(filters.dayOfWeek);

    // Support filtering by sectionId through sectionSubject relation
    if (filters.sectionId) {
      where.sectionSubject = { sectionId: filters.sectionId };
    }

    const rows = await prisma.timetableEntry.findMany({
      where,
      include: {
        academicYear: { select: { id: true, name: true } },
        period: { select: { id: true, name: true, startTime: true, endTime: true, sortOrder: true } },
        sectionSubject: {
          select: {
            id: true,
            section: { select: { id: true, sectionName: true, grade: { select: { gradeName: true } } } },
            subject: { select: { id: true, subjectName: true } },
          },
        },
        teacherAssignment: {
          select: {
            id: true,
            teacher: { select: { id: true, fullName: true } },
          },
        },
      },
      orderBy: [
        { dayOfWeek: "asc" },
        { period: { sortOrder: "asc" } },
      ],
    });

    return rows.map(mapEntryOut);
  }

  async update(id, data, tenantId) {
    const existing = await prisma.timetableEntry.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return null;

    const toUpdate = mapEntryIn(data, tenantId);
    delete toUpdate.tenantId;
    delete toUpdate.academicYearId; // Don't allow changing academic year
    delete toUpdate.sectionSubjectId; // Don't allow changing section-subject

    Object.keys(toUpdate).forEach((k) => toUpdate[k] === undefined && delete toUpdate[k]);

    // Merge existing data with updates for conflict validation
    const mergedData = {
      academicYearId: existing.academicYearId,
      dayOfWeek: toUpdate.dayOfWeek ?? existing.dayOfWeek,
      periodId: toUpdate.periodId ?? existing.periodId,
      teacherAssignmentId: toUpdate.teacherAssignmentId ?? existing.teacherAssignmentId,
      room: toUpdate.room !== undefined ? toUpdate.room : existing.room,
    };

    // Validate conflicts (teacher availability, teacher double-booking, room conflict)
    await this.#validateConflicts(mergedData, tenantId, id);

    await prisma.timetableEntry.update({
      where: { id },
      data: toUpdate,
    });

    return this.getById(id, tenantId);
  }

  async delete(id, tenantId) {
    const existing = await prisma.timetableEntry.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return null;

    await prisma.timetableEntry.delete({
      where: { id },
    });

    return mapEntryOut(existing);
  }

  // Bulk create entries for a section's timetable grid
  async bulkCreate(entries, tenantId) {
    if (!Array.isArray(entries) || entries.length === 0) {
      throw new Error("Entries array is required.");
    }

    const results = [];
    const errors = [];

    for (const entry of entries) {
      try {
        const created = await this.create(entry, tenantId);
        results.push(created);
      } catch (error) {
        errors.push({ entry, error: error.message });
      }
    }

    return { results, errors };
  }

  // Get timetable grid for a section (grouped by day)
  async getGridForSection(tenantId, sectionId, academicYearId) {
    const entries = await prisma.timetableEntry.findMany({
      where: {
        tenantId,
        academicYearId,
        sectionSubject: { sectionId },
      },
      include: {
        period: { select: { id: true, name: true, startTime: true, endTime: true, sortOrder: true } },
        sectionSubject: {
          select: {
            id: true,
            section: { select: { id: true, sectionName: true, grade: { select: { gradeName: true } } } },
            subject: { select: { id: true, subjectName: true } },
          },
        },
        teacherAssignment: {
          select: {
            id: true,
            teacher: { select: { id: true, fullName: true } },
          },
        },
      },
      orderBy: [
        { dayOfWeek: "asc" },
        { period: { sortOrder: "asc" } },
      ],
    });

    return entries.map(mapEntryOut);
  }

  /**
   * Copy all entries from one weekday onto another for the same section + year.
   * Skips periods that already have an entry on the target day.
   */
  async copyDay(data, tenantId) {
    const { sectionId, academicYearId, sourceDayOfWeek, targetDayOfWeek } = data || {};
    if (!sectionId) throw new Error("Section is required.");
    if (!academicYearId) throw new Error("Academic year is required.");
    if (sourceDayOfWeek === undefined || sourceDayOfWeek === null) {
      throw new Error("Source day is required.");
    }
    if (targetDayOfWeek === undefined || targetDayOfWeek === null) {
      throw new Error("Target day is required.");
    }
    if (Number(sourceDayOfWeek) === Number(targetDayOfWeek)) {
      throw new Error("Source and target days must be different.");
    }

    const sourceDay = mapDayOfWeekToEnum(sourceDayOfWeek);
    const targetDay = mapDayOfWeekToEnum(targetDayOfWeek);
    const sourceLabel = DAY_OF_WEEK_MAP[sourceDayOfWeek] || sourceDay;
    const targetLabel = DAY_OF_WEEK_MAP[targetDayOfWeek] || targetDay;

    const sourceEntries = await prisma.timetableEntry.findMany({
      where: {
        tenantId,
        academicYearId,
        dayOfWeek: sourceDay,
        sectionSubject: { sectionId },
      },
    });

    if (sourceEntries.length === 0) {
      throw new Error(`No ${sourceLabel} entries to copy. Fill ${sourceLabel} first.`);
    }

    const existingTarget = await prisma.timetableEntry.findMany({
      where: {
        tenantId,
        academicYearId,
        dayOfWeek: targetDay,
        sectionSubject: { sectionId },
      },
      select: { periodId: true },
    });
    const occupied = new Set(existingTarget.map((row) => row.periodId));

    const created = [];
    const skipped = [];
    const errors = [];

    for (const entry of sourceEntries) {
      if (occupied.has(entry.periodId)) {
        skipped.push(entry.periodId);
        continue;
      }
      try {
        const copied = await this.create(
          {
            academicYearId: entry.academicYearId,
            dayOfWeek: targetDayOfWeek,
            periodId: entry.periodId,
            sectionSubjectId: entry.sectionSubjectId,
            teacherAssignmentId: entry.teacherAssignmentId,
            room: entry.room,
          },
          tenantId,
          { skipAvailability: true }
        );
        created.push(copied);
      } catch (error) {
        errors.push({
          periodId: entry.periodId,
          error: error.message || `Failed to copy period to ${targetLabel}.`,
        });
      }
    }

    return {
      created,
      skipped,
      errors,
      sourceDay: sourceLabel,
      targetDay: targetLabel,
    };
  }
}

export default new TimetableEntryService();
