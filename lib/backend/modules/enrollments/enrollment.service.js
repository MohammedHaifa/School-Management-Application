import { prisma } from "../../lib/prisma.js";

function mapEnrollmentOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    studentId: row.studentId,
    academicYearId: row.academicYearId,
    gradeId: row.gradeId,
    sectionId: row.sectionId,
    rollNumber: row.rollNumber,
    status: row.status,
    schoolTransportOptedIn: !!row.schoolTransportOptedIn,
    hostelOptedIn: !!row.hostelOptedIn,
    joinedAt: row.joinedAt,
    leftAt: row.leftAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    student: row.student
      ? {
          id: row.student.id,
          firstName: row.student.firstName,
          lastName: row.student.lastName,
          admissionNumber: row.student.admissionNumber || null,
        }
      : null,
    section: row.section
      ? {
          id: row.section.id,
          sectionName: row.section.sectionName,
        }
      : null,
    academicYear: row.academicYear
      ? {
          id: row.academicYear.id,
          name: row.academicYear.name,
        }
      : null,
    grade: row.grade
      ? {
          id: row.grade.id,
          gradeName: row.grade.gradeName,
        }
      : null,
  };
}

async function getAllEnrollments(tenantId, filters = {}) {
  const where = { tenantId };
  if (filters.id) where.id = filters.id;
  if (filters.sectionId) {
    if (filters.allowedSectionIds && !filters.allowedSectionIds.includes(filters.sectionId)) {
      return [];
    }
    where.sectionId = filters.sectionId;
  } else if (filters.allowedSectionIds) {
    if (!filters.allowedSectionIds.length) return [];
    where.sectionId = { in: filters.allowedSectionIds };
  }
  if (filters.academicYearId) where.academicYearId = filters.academicYearId;
  if (filters.gradeId) where.gradeId = filters.gradeId;
  if (filters.status) where.status = filters.status;
  if (filters.schoolTransportOptedIn === "true" || filters.schoolTransportOptedIn === true) {
    where.schoolTransportOptedIn = true;
  }
  if (filters.hostelOptedIn === "true" || filters.hostelOptedIn === true) {
    where.hostelOptedIn = true;
  }
  if (filters.hostelOptedIn === "false" || filters.hostelOptedIn === false) {
    where.hostelOptedIn = false;
  }
  if (filters.search) {
    const q = String(filters.search).trim();
    if (q) {
      where.OR = [
        { rollNumber: { contains: q, mode: "insensitive" } },
        { student: { firstName: { contains: q, mode: "insensitive" } } },
        { student: { lastName: { contains: q, mode: "insensitive" } } },
        { student: { admissionNumber: { contains: q, mode: "insensitive" } } },
      ];
    }
  }

  const enrollments = await prisma.studentEnrollment.findMany({
    where,
    include: {
      student: true,
      section: true,
      academicYear: true,
      grade: true,
    },
    orderBy: [{ rollNumber: "asc" }],
    take: filters.search || filters.id ? Number(filters.limit) || 8 : undefined,
  });
  return enrollments.map(mapEnrollmentOut);
}

export default {
  getAllEnrollments,
};
