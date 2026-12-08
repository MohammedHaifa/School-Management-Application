import { prisma } from "../../lib/prisma.js";

function mapStructureIn(data = {}, tenantId) {
  const out = { tenantId };

  if (data.name !== undefined) out.name = data.name;
  if (data.description !== undefined) out.description = data.description || null;

  return out;
}

function mapStructureOut(row) {
  if (!row) return null;

  const periodRows = Array.isArray(row.periods) ? row.periods : [];
  // Teaching slots only (class / sports / leisure / study_hour); breaks & lunch counted separately
  const classLike = periodRows.filter(
    (p) => p.type === "class" || p.type === "sports" || p.type === "leisure" || p.type === "study_hour"
  ).length;
  const breakLike = periodRows.filter(
    (p) => p.type === "break" || p.type === "lunch"
  ).length;
  // Fallback when only _count is loaded (no period type breakdown)
  const totalFromCount = row._count?.periods ?? periodRows.length ?? 0;
  const periodCount = periodRows.length > 0 ? classLike : totalFromCount;
  const breakCount = periodRows.length > 0 ? breakLike : 0;

  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    description: row.description,
    /** Teaching periods (excludes break/lunch) */
    periodCount,
    /** Break + lunch slots */
    breakCount,
    /** All time slots */
    totalSlots: periodRows.length > 0 ? periodRows.length : totalFromCount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

class TimetableStructureService {
  async create(data, tenantId) {
    if (!data?.name) {
      throw new Error("Structure name is required.");
    }

    const toCreate = mapStructureIn(data, tenantId);

    const duplicate = await prisma.timetableStructure.findFirst({
      where: { tenantId, name: toCreate.name },
      select: { id: true },
    });
    if (duplicate) {
      throw new Error("A timetable structure with this name already exists.");
    }

    try {
      const created = await prisma.timetableStructure.create({
        data: toCreate,
        include: {
          periods: { select: { type: true } },
          _count: { select: { periods: true } },
        },
      });
      return mapStructureOut(created);
    } catch (error) {
      if (error?.code === "P2002") {
        throw new Error("A timetable structure with this name already exists.");
      }
      throw error;
    }
  }

  async getById(id, tenantId) {
    const row = await prisma.timetableStructure.findFirst({
      where: { id, tenantId },
      include: {
        periods: { select: { type: true } },
        _count: { select: { periods: true } },
      },
    });
    return mapStructureOut(row);
  }

  async getAll(tenantId) {
    const rows = await prisma.timetableStructure.findMany({
      where: { tenantId },
      include: {
        periods: { select: { type: true } },
        _count: { select: { periods: true } },
      },
      orderBy: [{ createdAt: "desc" }],
    });

    return rows.map(mapStructureOut);
  }

  async update(id, data, tenantId) {
    const existing = await prisma.timetableStructure.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return null;

    const toUpdate = mapStructureIn(data, tenantId);
    delete toUpdate.tenantId;

    Object.keys(toUpdate).forEach((k) => toUpdate[k] === undefined && delete toUpdate[k]);

    if (toUpdate.name) {
      const duplicate = await prisma.timetableStructure.findFirst({
        where: { tenantId, name: toUpdate.name, id: { not: id } },
        select: { id: true },
      });
      if (duplicate) {
        throw new Error("A timetable structure with this name already exists.");
      }
    }

    try {
      await prisma.timetableStructure.update({
        where: { id },
        data: toUpdate,
      });
    } catch (error) {
      if (error?.code === "P2002") {
        throw new Error("A timetable structure with this name already exists.");
      }
      throw error;
    }

    return this.getById(id, tenantId);
  }

  async delete(id, tenantId) {
    const existing = await prisma.timetableStructure.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return null;

    // Check if any sections reference this structure
    const referenced = await prisma.section.findFirst({
      where: { structureId: id, tenantId },
      select: { id: true },
    });
    if (referenced) {
      throw new Error(
        "Cannot delete this timetable structure as it is assigned to one or more sections. Remove the section assignments first."
      );
    }

    await prisma.timetableStructure.delete({
      where: { id },
    });

    return mapStructureOut(existing);
  }
}

export default new TimetableStructureService();
