import { prisma } from "../../lib/prisma.js";
import idSequenceService from "../id-sequence/id-sequence.service.js";
import {
  assertTeacherFormats,
  requireValidEmail,
  requireValidPassword,
} from "../../utils/format-validation.js";
import { assertTeacherUniqueness } from "../../utils/uniqueness.js";
import { createRegistrationToken } from "../communication/admin-invite-sms.js";

const GENDERS = ["Male", "Female", "Other"];
const EMPLOYEE_TYPES = [
  "teacher",
  "driver",
  "clerk",
  "office_boy",
  "admin",
  "accountant",
  "security",
  "cleaner",
  "other",
];

function emptyToNull(value) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  if (typeof value === "number" && Number.isNaN(value)) return null;
  return value;
}

function toNullableNumber(value, { integer = false } = {}) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return integer ? Math.trunc(n) : n;
}

function normalizeGender(value) {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const match = GENDERS.find((item) => item.toLowerCase() === raw.toLowerCase());
  return match || null;
}

export function friendlyTeacherError(error, fallback = "Could not save staff.") {
  const msg = String(error?.message || "");
  if (/gender/i.test(msg) && /Invalid|Expected|required/i.test(msg)) {
    return "Please select a gender.";
  }
  if (/employeeType/i.test(msg) && /Invalid|Expected/i.test(msg)) {
    return "Please select an employee type.";
  }
  if (/drivingExperienceYears|yearsOfExperience/i.test(msg)) {
    return "Experience must be a valid number.";
  }
  if (/Invalid `prisma|prisma\./i.test(msg)) {
    return "Some fields are invalid. Please review the form and try again.";
  }
  return msg || fallback;
}

// Mapper for Teacher base data
function mapTeacherIn(data = {}, tenantId) {
  const out = { tenantId };

  if (data.fullName !== undefined) out.fullName = data.fullName;
  if (data.email !== undefined) out.email = emptyToNull(data.email);
  if (data.phone !== undefined) out.phone = emptyToNull(data.phone);
  if (data.gender !== undefined) {
    const gender = normalizeGender(data.gender);
    if (gender) out.gender = gender;
  }
  if (data.employeeCode !== undefined) out.employeeCode = emptyToNull(data.employeeCode);
  if (data.userId !== undefined) out.userId = emptyToNull(data.userId);
  if (data.profilePhotoUrl !== undefined) out.profilePhotoUrl = emptyToNull(data.profilePhotoUrl);
  if (data.dateOfBirth !== undefined) out.dateOfBirth = data.dateOfBirth ? new Date(data.dateOfBirth) : null;
  if (data.dateOfJoining !== undefined) out.dateOfJoining = data.dateOfJoining ? new Date(data.dateOfJoining) : null;
  if (data.yearsOfExperience !== undefined) out.yearsOfExperience = toNullableNumber(data.yearsOfExperience);

  if (data.employeeType !== undefined) {
    const type = emptyToNull(data.employeeType);
    if (type) {
      if (!EMPLOYEE_TYPES.includes(type)) {
        throw new Error("Please select a valid employee type.");
      }
      out.employeeType = type;
    }
  }
  if (data.governmentIdType !== undefined) out.governmentIdType = emptyToNull(data.governmentIdType);
  if (data.governmentIdNumber !== undefined) out.governmentIdNumber = emptyToNull(data.governmentIdNumber);
  if (data.governmentIdUrl !== undefined) out.governmentIdUrl = emptyToNull(data.governmentIdUrl);

  const employeeType = out.employeeType || data.employeeType;
  if (employeeType === "driver") {
    if (data.drivingLicenseNumber !== undefined) out.drivingLicenseNumber = emptyToNull(data.drivingLicenseNumber);
    if (data.drivingLicenseUrl !== undefined) out.drivingLicenseUrl = emptyToNull(data.drivingLicenseUrl);
    if (data.drivingExperienceYears !== undefined) {
      out.drivingExperienceYears = toNullableNumber(data.drivingExperienceYears, { integer: true });
    }
    if (data.vehicleType !== undefined) out.vehicleType = emptyToNull(data.vehicleType);
    if (data.licenseExpiryDate !== undefined) {
      out.licenseExpiryDate = data.licenseExpiryDate ? new Date(data.licenseExpiryDate) : null;
    }
    if (data.medicalCertificateUrl !== undefined) {
      out.medicalCertificateUrl = emptyToNull(data.medicalCertificateUrl);
    }
  }

  return out;
}

// Mapper for Teacher output
function mapTeacherOut(row) {
  if (!row) return null;

  return {
    id: row.id,
    tenantId: row.tenantId,
    userId: row.userId,
    fullName: row.fullName,
    email: row.email,
    phone: row.phone,
    gender: row.gender,
    employeeCode: row.employeeCode,
    employeeType: row.employeeType,
    profilePhotoUrl: row.profilePhotoUrl,
    dateOfBirth: row.dateOfBirth,
    dateOfJoining: row.dateOfJoining,
    yearsOfExperience: row.yearsOfExperience,
    governmentIdType: row.governmentIdType,
    governmentIdNumber: row.governmentIdNumber,
    governmentIdUrl: row.governmentIdUrl,
    drivingLicenseNumber: row.drivingLicenseNumber,
    drivingLicenseUrl: row.drivingLicenseUrl,
    drivingExperienceYears: row.drivingExperienceYears,
    vehicleType: row.vehicleType,
    licenseExpiryDate: row.licenseExpiryDate,
    medicalCertificateUrl: row.medicalCertificateUrl,
    isRegistered: row.isRegistered,
    registrationToken: row.registrationToken,
    registrationTokenExp: row.registrationTokenExp,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    qualifications: row.qualifications ? row.qualifications.map(mapQualificationOut) : [],
    employmentHistory: row.employmentHistory ? row.employmentHistory.map(mapEmploymentHistoryOut) : [],
  };
}

// Mapper for Teacher with user info
function mapTeacherWithUserOut(row) {
  if (!row) return null;

  const base = mapTeacherOut(row);
  return {
    ...base,
    user: row.user ? {
      id: row.user.id,
      fullName: row.user.fullName,
      email: row.user.email,
    } : null,
  };
}

// Mapper for TeacherQualification
function mapQualificationIn(data = {}, tenantId, teacherId) {
  const out = { tenantId, teacherId };

  if (data.qualificationName !== undefined) out.qualificationName = data.qualificationName;
  if (data.specialization !== undefined) out.specialization = data.specialization;
  if (data.institution !== undefined) out.institution = data.institution;
  if (data.score !== undefined) out.score = data.score;
  if (data.yearOfPassing !== undefined) out.yearOfPassing = data.yearOfPassing;
  if (data.documentUrl !== undefined) out.documentUrl = data.documentUrl;

  return out;
}

function mapQualificationOut(row) {
  if (!row) return null;

  return {
    id: row.id,
    tenantId: row.tenantId,
    teacherId: row.teacherId,
    qualificationName: row.qualificationName,
    specialization: row.specialization,
    institution: row.institution,
    score: row.score,
    yearOfPassing: row.yearOfPassing,
    documentUrl: row.documentUrl,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// Mapper for TeacherEmploymentHistory
function mapEmploymentHistoryIn(data = {}, tenantId, teacherId) {
  const out = { tenantId, teacherId };

  if (data.organizationName !== undefined) out.organizationName = data.organizationName;
  if (data.role !== undefined) out.role = data.role;
  if (data.startDate !== undefined) {
    out.startDate = data.startDate ? new Date(data.startDate) : null;
  }
  if (data.endDate !== undefined) {
    out.endDate = data.endDate ? new Date(data.endDate) : null;
  }
  if (data.reasonForLeaving !== undefined) out.reasonForLeaving = data.reasonForLeaving;
  if (data.experienceYears !== undefined) out.experienceYears = data.experienceYears;

  return out;
}

function mapEmploymentHistoryOut(row) {
  if (!row) return null;

  return {
    id: row.id,
    tenantId: row.tenantId,
    teacherId: row.teacherId,
    organizationName: row.organizationName,
    role: row.role,
    startDate: row.startDate,
    endDate: row.endDate,
    reasonForLeaving: row.reasonForLeaving,
    experienceYears: row.experienceYears,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

class TeachersService {
  // ==================== TEACHER CRUD ====================

  async createTeacher(data, tenantId) {
    if (!data?.fullName) {
      throw new Error("fullName is required to create a teacher.");
    }
    assertTeacherFormats(data);
    await assertTeacherUniqueness(prisma, data, tenantId);

    // Auto-generate employee code if a pattern is configured and no code is provided
    if (!data.employeeCode) {
      try {
        data.employeeCode = await idSequenceService.generateNextId(
          tenantId,
          "employee_code",
          null, // employee code is not academic year specific
          null  // entityId set after creation
        );
      } catch (err) {
        console.warn("Failed to auto-generate employee code:", err.message);
        // Continue without auto-generated code — admin can set manually
      }
    }

    // Check for duplicate employeeCode if provided
    if (data.employeeCode) {
      const existing = await prisma.teacher.findFirst({
        where: {
          tenantId,
          employeeCode: data.employeeCode,
        },
      });
      if (existing) {
        throw new Error(`Teacher with employeeCode '${data.employeeCode}' already exists in this tenant.`);
      }
    }

    const toCreate = mapTeacherIn(data, tenantId);
    if (!toCreate.gender) {
      throw new Error("Gender is required");
    }
    try {
      const created = await prisma.teacher.create({
        data: toCreate,
        include: {
          qualifications: true,
          employmentHistory: true,
          user: { select: { id: true, fullName: true, email: true } },
        },
      });
      return mapTeacherWithUserOut(created);
    } catch (error) {
      if (/Invalid value for argument `?gender`?/i.test(error?.message || "") || /Expected Gender/i.test(error?.message || "")) {
        throw new Error("Gender is required");
      }
      throw error;
    }
  }

  async getTeacherById(id, tenantId) {
    const row = await prisma.teacher.findFirst({
      where: { id, tenantId },
      include: {
        qualifications: true,
        employmentHistory: true,
        user: { select: { id: true, fullName: true, email: true } },
      },
    });
    return mapTeacherWithUserOut(row);
  }

  /**
   * List staff/teachers for a tenant.
   * @param {object} [filters]
   * @param {string} [filters.employeeType] - single type e.g. "teacher" | "driver"
   * @param {boolean|string} [filters.teachersOnly] - if true/"true", force employeeType=teacher
   * @param {string} [filters.status] - e.g. "active"
   */
  async getAllTeachers(tenantId, filters = {}) {
    const where = { tenantId };

    const teachersOnly =
      filters.teachersOnly === true ||
      filters.teachersOnly === "true" ||
      filters.teachersOnly === "1";

    if (teachersOnly) {
      where.employeeType = "teacher";
    } else if (filters.employeeType) {
      where.employeeType = String(filters.employeeType);
    }

    if (filters.status) {
      where.status = String(filters.status);
    }

    const search = String(filters.search || "").trim();
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: "insensitive" } },
        { employeeCode: { contains: search, mode: "insensitive" } },
      ];
    }

    const rows = await prisma.teacher.findMany({
      where,
      include: {
        qualifications: true,
        employmentHistory: true,
        user: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: [{ createdAt: "desc" }],
      take: search ? 40 : undefined,
    });
    return rows.map(mapTeacherWithUserOut);
  }

  async updateTeacher(id, data, tenantId) {
    // Verify teacher exists
    const existing = await prisma.teacher.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return null;

    // Check for duplicate employeeCode if being updated
    if (data.employeeCode && data.employeeCode !== existing.employeeCode) {
      const duplicate = await prisma.teacher.findFirst({
        where: {
          tenantId,
          employeeCode: data.employeeCode,
          id: { not: id },
        },
      });
      if (duplicate) {
        throw new Error(`Teacher with employeeCode '${data.employeeCode}' already exists.`);
      }
    }

    assertTeacherFormats(data);
    await assertTeacherUniqueness(prisma, data, tenantId, id);
    const toUpdate = mapTeacherIn(data, tenantId);
    delete toUpdate.tenantId; // Don't update tenantId

    try {
      await prisma.teacher.update({
        where: { id },
        data: toUpdate,
      });
    } catch (error) {
      throw new Error(friendlyTeacherError(error));
    }

    // The update is already stored. A failed follow-up read must not make the
    // client show an error for a save that succeeded.
    try {
      const saved = await this.getTeacherById(id, tenantId);
      return saved || { id };
    } catch (error) {
      console.warn("Staff saved, but the follow-up read failed:", error?.message || error);
      return { id };
    }
  }

  async getEligibleTeachers(sectionSubjectId, role, tenantId) {
    if (!sectionSubjectId) {
      throw new Error("sectionSubjectId is required.");
    }

    // Get the sectionSubject with section, grade, and subject info
    const sectionSubject = await prisma.sectionSubject.findFirst({
      where: { id: sectionSubjectId, tenantId },
      include: {
        section: {
          include: {
            grade: { select: { id: true, gradeName: true, courseId: true } },
          },
        },
        subject: { select: { id: true, subjectName: true } },
      },
    });

    if (!sectionSubject) {
      throw new Error("Section subject mapping not found.");
    }

    const { section, subject } = sectionSubject;
    const grade = section.grade;

    // Find all active teachers with capabilities matching this subject
    const capabilities = await prisma.teacherCapability.findMany({
      where: {
        tenantId,
        subjectId: subject.id,
      },
      include: {
        teacher: {
          select: {
            id: true,
            fullName: true,
            employeeCode: true,
            email: true,
            phone: true,
            yearsOfExperience: true,
            status: true,
            employeeType: true,
          },
        },
      },
    });

    // Filter to only active teaching staff and those whose capability matches the section's course/grade
    const eligibleTeachers = capabilities
      .filter((cap) => {
        // Must be teaching staff (not clerk/driver/etc.)
        if (!cap.teacher || cap.teacher.employeeType !== "teacher") return false;

        // Teacher must be active
        if (cap.teacher.status !== "active") return false;

        // If capability has courseId, it must match section's grade.courseId
        if (cap.courseId && cap.courseId !== grade.courseId) return false;
        // If capability has gradeId, it must match section's gradeId
        if (cap.gradeId && cap.gradeId !== grade.id) return false;

        // If role is class_teacher, teacher must have canBeClassTeacher
        if (role === "class_teacher" && !cap.canBeClassTeacher) return false;

        return true;
      })
      .map((cap) => ({
        teacherId: cap.teacher.id,
        fullName: cap.teacher.fullName,
        employeeCode: cap.teacher.employeeCode,
        email: cap.teacher.email,
        phone: cap.teacher.phone,
        yearsOfExperience: cap.teacher.yearsOfExperience,
        capabilityId: cap.id,
        expertiseLevel: cap.expertiseLevel,
        isPrimary: cap.isPrimary,
        priorityScore: cap.priorityScore,
        canBeClassTeacher: cap.canBeClassTeacher,
        // Calculate match specificity for sorting
        matchSpecificity: this._getMatchSpecificity(cap, grade),
      }));

    // Remove duplicates (same teacher may have multiple capabilities for same subject)
    const uniqueTeachers = [];
    const seenTeacherIds = new Set();

    for (const teacher of eligibleTeachers) {
      if (!seenTeacherIds.has(teacher.teacherId)) {
        seenTeacherIds.add(teacher.teacherId);
        uniqueTeachers.push(teacher);
      } else {
        // If we already have this teacher, keep the one with higher specificity/priority
        const existingIndex = uniqueTeachers.findIndex(
          (t) => t.teacherId === teacher.teacherId
        );
        if (existingIndex >= 0) {
          const existing = uniqueTeachers[existingIndex];
          // Replace if this entry has higher specificity or priority
          if (
            teacher.matchSpecificity > existing.matchSpecificity ||
            (teacher.matchSpecificity === existing.matchSpecificity &&
              teacher.priorityScore > existing.priorityScore)
          ) {
            uniqueTeachers[existingIndex] = teacher;
          }
        }
      }
    }

    // Sort by: isPrimary desc, expertiseLevel desc, priorityScore desc, yearsOfExperience desc, fullName asc
    const expertiseOrder = { expert: 4, advanced: 3, intermediate: 2, beginner: 1 };

    uniqueTeachers.sort((a, b) => {
      // Primary teachers first
      if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
      // Higher expertise first
      const expDiff = (expertiseOrder[b.expertiseLevel] || 0) - (expertiseOrder[a.expertiseLevel] || 0);
      if (expDiff !== 0) return expDiff;
      // Higher priority score first
      if (a.priorityScore !== b.priorityScore) return b.priorityScore - a.priorityScore;
      // More experience first
      const expYearsDiff = (b.yearsOfExperience || 0) - (a.yearsOfExperience || 0);
      if (expYearsDiff !== 0) return expYearsDiff;
      // Alphabetical by name
      return (a.fullName || "").localeCompare(b.fullName || "");
    });

    return uniqueTeachers;
  }

  _getMatchSpecificity(capability, grade) {
    // Higher number = more specific match
    // 4 = exact match (subject + course + grade)
    // 3 = subject + course + all grades
    // 2 = subject + all courses + grade
    // 1 = subject + all courses + all grades
    if (capability.courseId && capability.gradeId) return 4;
    if (capability.courseId && !capability.gradeId) return 3;
    if (!capability.courseId && capability.gradeId) return 2;
    return 1;
  }

  async deleteTeacher(id, tenantId) {
    const existing = await prisma.teacher.findFirst({
      where: { id, tenantId },
      include: {
        qualifications: true,
        employmentHistory: true,
        user: { select: { id: true, fullName: true, email: true } },
      },
    });
    if (!existing) return null;

    // RESTRICT relations — block delete with a clear reason instead of a raw 400
    const [hostelLinks, driverLinks, libraryIssues] = await Promise.all([
      prisma.hostelStaffAssignment.count({
        where: { tenantId, teacherId: id },
      }),
      prisma.vehicleDriverAssignment.count({
        where: { tenantId, driverId: id },
      }),
      prisma.libraryIssue.count({
        where: { tenantId, borrowerTeacherId: id },
      }),
    ]);

    const blockers = [];
    if (hostelLinks > 0) {
      blockers.push(
        `${hostelLinks} hostel staff assignment(s) — remove them first`
      );
    }
    if (driverLinks > 0) {
      blockers.push(
        `${driverLinks} vehicle driver assignment(s) — remove them first`
      );
    }
    if (libraryIssues > 0) {
      blockers.push(
        `${libraryIssues} library issue(s) — mark inactive instead`
      );
    }

    // Timetable entries reference TeacherAssignment with onDelete: NoAction.
    // Cascading teacher → assignments would fail if entries still point at them.
    const assignmentIds = (
      await prisma.teacherAssignment.findMany({
        where: { tenantId, teacherId: id },
        select: { id: true },
      })
    ).map((a) => a.id);

    if (assignmentIds.length > 0) {
      const timetableLinks = await prisma.timetableEntry.count({
        where: {
          tenantId,
          teacherAssignmentId: { in: assignmentIds },
        },
      });
      if (timetableLinks > 0) {
        blockers.push(
          `${timetableLinks} timetable entr${timetableLinks === 1 ? "y" : "ies"} still use this staff’s assignments — clear or reassign them first`
        );
      }
    }

    if (blockers.length > 0) {
      throw new Error(
        `Cannot delete ${existing.fullName}: ${blockers.join("; ")}.`
      );
    }

    // Composite FKs with onDelete: SetNull try to NULL both (fkId, tenantId).
    // tenantId is NOT NULL on those rows, so Postgres fails. Clear only the
    // optional staff FK columns before deleting the teacher.
    await prisma.$transaction(async (tx) => {
      await tx.section.updateMany({
        where: { tenantId, sectionInChargeId: id },
        data: { sectionInChargeId: null },
      });
      await tx.examSchedulePaper.updateMany({
        where: { tenantId, inChargeId: id },
        data: { inChargeId: null },
      });
      await tx.visitor.updateMany({
        where: { tenantId, pointOfContactId: id },
        data: { pointOfContactId: null },
      });
      await tx.leaveRequest.updateMany({
        where: { tenantId, employeeId: id },
        data: { employeeId: null },
      });

      // Assignments cascade from teacher; detach timetable entries first if any remain
      if (assignmentIds.length > 0) {
        await tx.timetableEntry.updateMany({
          where: {
            tenantId,
            teacherAssignmentId: { in: assignmentIds },
          },
          data: { teacherAssignmentId: null },
        });
      }

      await tx.teacher.delete({
        where: { id },
      });
    });

    return mapTeacherWithUserOut(existing);
  }

  // ==================== QUALIFICATIONS ====================

  async addQualification(teacherId, data, tenantId) {
    // Verify teacher exists
    const teacher = await prisma.teacher.findFirst({
      where: { id: teacherId, tenantId },
    });
    if (!teacher) {
      throw new Error("Teacher not found.");
    }

    if (!data?.qualificationName) {
      throw new Error("qualificationName is required.");
    }

    const toCreate = mapQualificationIn(data, tenantId, teacherId);
    const created = await prisma.teacherQualification.create({
      data: toCreate,
    });

    return mapQualificationOut(created);
  }

  async getQualificationById(id, tenantId) {
    const row = await prisma.teacherQualification.findFirst({
      where: { id, tenantId },
    });
    return mapQualificationOut(row);
  }

  async getQualificationsByTeacher(teacherId, tenantId) {
    const rows = await prisma.teacherQualification.findMany({
      where: { teacherId, tenantId },
      orderBy: [{ createdAt: "desc" }],
    });
    return rows.map(mapQualificationOut);
  }

  async updateQualification(id, data, tenantId) {
    const existing = await prisma.teacherQualification.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return null;

    const toUpdate = mapQualificationIn(data, tenantId, existing.teacherId);
    delete toUpdate.tenantId;
    delete toUpdate.teacherId;

    Object.keys(toUpdate).forEach((k) => toUpdate[k] === undefined && delete toUpdate[k]);

    await prisma.teacherQualification.update({
      where: { id },
      data: toUpdate,
    });

    return this.getQualificationById(id, tenantId);
  }

  async deleteQualification(id, tenantId) {
    const existing = await prisma.teacherQualification.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return null;

    await prisma.teacherQualification.delete({
      where: { id },
    });

    return mapQualificationOut(existing);
  }

  // ==================== EMPLOYMENT HISTORY ====================

  async addEmploymentHistory(teacherId, data, tenantId) {
    // Verify teacher exists
    const teacher = await prisma.teacher.findFirst({
      where: { id: teacherId, tenantId },
    });
    if (!teacher) {
      throw new Error("Teacher not found.");
    }

    if (!data?.organizationName || !data?.role) {
      throw new Error("organizationName and role are required.");
    }

    const toCreate = mapEmploymentHistoryIn(data, tenantId, teacherId);
    const created = await prisma.teacherEmploymentHistory.create({
      data: toCreate,
    });

    return mapEmploymentHistoryOut(created);
  }

  async getEmploymentHistoryById(id, tenantId) {
    const row = await prisma.teacherEmploymentHistory.findFirst({
      where: { id, tenantId },
    });
    return mapEmploymentHistoryOut(row);
  }

  async getEmploymentHistoryByTeacher(teacherId, tenantId) {
    const rows = await prisma.teacherEmploymentHistory.findMany({
      where: { teacherId, tenantId },
      orderBy: [{ createdAt: "desc" }],
    });
    return rows.map(mapEmploymentHistoryOut);
  }

  async updateEmploymentHistory(id, data, tenantId) {
    const existing = await prisma.teacherEmploymentHistory.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return null;

    const toUpdate = mapEmploymentHistoryIn(data, tenantId, existing.teacherId);
    delete toUpdate.tenantId;
    delete toUpdate.teacherId;

    Object.keys(toUpdate).forEach((k) => toUpdate[k] === undefined && delete toUpdate[k]);

    await prisma.teacherEmploymentHistory.update({
      where: { id },
      data: toUpdate,
    });

    return this.getEmploymentHistoryById(id, tenantId);
  }

  async deleteEmploymentHistory(id, tenantId) {
    const existing = await prisma.teacherEmploymentHistory.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return null;

    await prisma.teacherEmploymentHistory.delete({
      where: { id },
    });

    return mapEmploymentHistoryOut(existing);
  }

  // ==================== STAFF REGISTRATION ====================

  async sendInvite(teacherId, tenantId, { headers } = {}) {
    const teacher = await prisma.teacher.findUnique({
      where: { id: teacherId, tenantId },
    });

    if (!teacher) {
      throw new Error("Staff member not found.");
    }

    if (teacher.isRegistered) {
      throw new Error("Staff member is already registered.");
    }

    if (!teacher.email) {
      throw new Error("Staff member has no email on file. Please add an email first.");
    }

    const token = createRegistrationToken();
    const tokenExp = new Date(Date.now() + 72 * 60 * 60 * 1000);

    await prisma.teacher.update({
      where: { id: teacherId, tenantId },
      data: {
        registrationToken: token,
        registrationTokenExp: tokenExp,
      },
    });

    const { buildAppUrl } = await import("../../utils/app-base-url.js");
    const inviteLink = await buildAppUrl(
      "/staff-register",
      { token },
      { headers, tenantId },
    );

    const { sendRegistrationLinkSms } = await import(
      "../communication/registration-invite-sms.js"
    );
    const sms = await sendRegistrationLinkSms({
      phone: teacher.phone,
      fullName: teacher.fullName,
      inviteLink,
      expiresInDays: 3,
      tenantId,
    });

    return {
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      phone: teacher.phone,
      email: teacher.email,
      employeeType: teacher.employeeType,
      token,
      tokenExpiresAt: tokenExp,
      inviteLink,
      sms,
    };
  }

  async validateInviteToken(token) {
    if (!token) throw new Error("Token is required.");

    const teacher = await prisma.teacher.findFirst({
      where: { registrationToken: token },
    });

    if (!teacher) throw new Error("Invalid or expired registration link.");
    if (teacher.isRegistered) throw new Error("This staff member has already registered.");
    if (teacher.registrationTokenExp && new Date() > teacher.registrationTokenExp) {
      throw new Error("Registration link has expired. Please request a new one.");
    }

    const missingFields = [];
    if (!teacher.email) missingFields.push("email");

    return {
      fullName: teacher.fullName,
      phone: teacher.phone || "",
      email: teacher.email || "",
      employeeType: teacher.employeeType,
      employeeCode: teacher.employeeCode || "",
      missingFields,
    };
  }

  async registerTeacher({ token, email, phone, password }) {
    if (!token) throw new Error("Registration token is required.");
    requireValidPassword(password);

    const teacher = await prisma.teacher.findFirst({
      where: { registrationToken: token },
    });

    if (!teacher) throw new Error("Invalid or expired registration link.");
    if (teacher.isRegistered) throw new Error("This staff member has already registered.");
    if (teacher.registrationTokenExp && new Date() > teacher.registrationTokenExp) {
      throw new Error("Registration link has expired. Please request a new one.");
    }

    const userEmail = email || teacher.email;
    requireValidEmail(userEmail);
    const userPhone = phone || teacher.phone;

    const existingUser = await prisma.user.findFirst({
      where: { tenantId: teacher.tenantId, email: userEmail },
    });
    if (existingUser) throw new Error("An account with this email already exists.");

    const bcrypt = (await import("bcryptjs")).default || (await import("bcryptjs"));
    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          tenantId: teacher.tenantId,
          fullName: teacher.fullName,
          email: userEmail,
          phone: userPhone,
          password: hashedPassword,
          isFirstLogin: false,
        },
      });

      const updateData = {
        userId: user.id,
        isRegistered: true,
        registrationToken: null,
        registrationTokenExp: null,
      };
      if (email && !teacher.email) updateData.email = email;
      if (phone && !teacher.phone) updateData.phone = phone;

      const updatedTeacher = await tx.teacher.update({
        where: { id: teacher.id, tenantId: teacher.tenantId },
        data: updateData,
      });

      return { user, teacher: updatedTeacher };
    });

    return {
      message: "Registration successful. Please sign in with your email and password.",
      email: userEmail,
      teacher: {
        id: result.teacher.id,
        fullName: result.teacher.fullName,
        employeeType: result.teacher.employeeType,
      },
    };
  }
}

export default new TeachersService();
