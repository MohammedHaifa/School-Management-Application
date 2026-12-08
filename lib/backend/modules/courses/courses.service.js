// Course service — list with counts; detail nested grades → sections (like buildings)
import { prisma } from "../../lib/prisma.js";
import { boardSlugFromSyllabusName } from "../learn/board-from-syllabus.js";

const syllabusSelect = { id: true, name: true, status: true };

function mapSyllabusLink(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    board: boardSlugFromSyllabusName(row.name),
  };
}

function emptyToNull(value) {
  if (value == null) return null;
  const text = String(value).trim();
  if (!text || text === "none") return null;
  return text;
}

async function resolvePublishedSyllabusId(id) {
  const syllabusId = emptyToNull(id);
  if (!syllabusId) return null;
  const row = await prisma.platformSyllabus.findFirst({
    where: { id: syllabusId, status: "published" },
    select: { id: true },
  });
  if (!row) throw new Error("Select a published curriculum.");
  return row.id;
}

class CourseService {
  static async listPublishedCurricula() {
    const rows = await prisma.platformSyllabus.findMany({
      where: { status: "published" },
      select: { id: true, name: true, description: true },
      orderBy: { name: "asc" },
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      board: boardSlugFromSyllabusName(row.name),
    }));
  }

  static async createCourse(data) {
    const courseName = String(data?.courseName || data?.name || "").trim();
    if (!courseName) throw new Error("Course name is required.");
    const description =
      data?.description != null ? String(data.description).trim() : "";
    const platformSyllabusId = await resolvePublishedSyllabusId(data?.platformSyllabusId);

    return prisma.course.create({
      data: {
        tenantId: data.tenantId,
        courseName,
        description: description || null,
        platformSyllabusId,
      },
      include: {
        platformSyllabus: { select: syllabusSelect },
        grades: {
          include: {
            sections: true,
            _count: { select: { sections: true } },
          },
        },
        _count: { select: { grades: true } },
      },
    }).then((course) => ({
      ...course,
      platformSyllabus: mapSyllabusLink(course.platformSyllabus),
    }));
  }

  static async getAllCourses(tenantId) {
    const courses = await prisma.course.findMany({
      where: { tenantId },
      orderBy: { createdAt: "desc" },
      include: {
        platformSyllabus: { select: syllabusSelect },
        _count: {
          select: { grades: true },
        },
        grades: {
          select: {
            id: true,
            _count: { select: { sections: true } },
          },
        },
      },
    });

    // Flatten counts for card UI: gradeCount + sectionCount
    return courses.map((c) => {
      const sectionCount = (c.grades || []).reduce(
        (sum, g) => sum + (g._count?.sections || 0),
        0
      );
      return {
        id: c.id,
        tenantId: c.tenantId,
        courseName: c.courseName,
        description: c.description,
        platformSyllabusId: c.platformSyllabusId,
        platformSyllabus: mapSyllabusLink(c.platformSyllabus),
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        gradeCount: c._count?.grades || 0,
        sectionCount,
      };
    });
  }

  static async getCourseById(courseId, tenantId) {
    const course = await prisma.course.findFirst({
      where: { id: courseId, tenantId },
      include: {
        platformSyllabus: { select: syllabusSelect },
        grades: {
          orderBy: { gradeName: "asc" },
          include: {
            sections: {
              orderBy: { sectionName: "asc" },
              include: {
                room: {
                  select: {
                    id: true,
                    roomNumber: true,
                    roomName: true,
                  },
                },
                sectionInCharge: {
                  select: {
                    id: true,
                    fullName: true,
                    employeeCode: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!course) return null;

    const sectionCount = (course.grades || []).reduce(
      (sum, g) => sum + (g.sections?.length || 0),
      0
    );

    return {
      ...course,
      platformSyllabus: mapSyllabusLink(course.platformSyllabus),
      gradeCount: course.grades?.length || 0,
      sectionCount,
    };
  }

  static async updateCourse(courseId, updates, tenantId) {
    const data = {};
    if (updates.courseName !== undefined) data.courseName = updates.courseName;
    if (updates.name !== undefined && updates.courseName === undefined) {
      data.courseName = updates.name;
    }
    if (updates.description !== undefined) data.description = updates.description;
    if (updates.platformSyllabusId !== undefined) {
      data.platformSyllabusId = await resolvePublishedSyllabusId(updates.platformSyllabusId);
    }

    const result = await prisma.course.updateMany({
      where: { id: courseId, tenantId },
      data,
    });

    if (result.count === 1) {
      return this.getCourseById(courseId, tenantId);
    }
    return { count: result.count };
  }

  static async deleteCourse(courseId, tenantId) {
    const result = await prisma.course.deleteMany({
      where: { id: courseId, tenantId },
    });
    return { count: result.count };
  }
}

export default CourseService;
