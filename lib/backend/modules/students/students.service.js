import { prisma } from "../../lib/prisma.js";
import idSequenceService from "../id-sequence/id-sequence.service.js";
import { signReadUrl } from "../uploads/uploads.service.js";
import {
  isSchoolTransportMode,
  syncEnrollmentTransportOptIn,
} from "../transportation/school-transport-opt-in.js";
import {
  getEnrollmentPickupPointId,
  upsertOnboardPickupAssignment,
} from "../transportation/onboard-transport-assignment.js";
import {
  isHostelerStatus,
  syncEnrollmentHostelOptIn,
} from "../hostel/hostel-opt-in.js";
import { assertStudentFormats } from "../../utils/format-validation.js";
import { assertStudentUniqueness, uniqueConstraintMessage } from "../../utils/uniqueness.js";

const STUDENT_DOC_FIELDS = {
  passport_photo: "studentPassportPhoto",
  father_photo: "fatherPassportPhoto",
  mother_photo: "motherPassportPhoto",
  guardian_photo: "guardianPassportPhoto",
  student_aadhaar: "studentAadhaarCopy",
  parents_aadhaar: "parentsAadharCopy",
  birth_certificate: "birthCertificateCopy",
  caste_certificate: "casteCertificateCopy",
  transfer_certificate: "tcCopy",
  conduct_certificate: "conductCertificateCopy",
  previous_marksheet: "previousYearsMarksheetCopy",
  income_certificate: "incomeCertificateCopy",
};

async function attachStudentDocuments(students, tenantId) {
  const list = Array.isArray(students) ? students : students ? [students] : [];
  if (!list.length) return students;
  const ids = list.map((row) => row.id).filter(Boolean);
  const uploads = await prisma.upload.findMany({
    where: { tenantId, entityType: "students", entityId: { in: ids } },
    orderBy: { uploadedAt: "desc" },
  });
  const docsByStudent = new Map();
  for (const upload of uploads) {
    const field = STUDENT_DOC_FIELDS[upload.documentType];
    if (!field) continue;
    const current = docsByStudent.get(upload.entityId) || {};
    if (!current[field]) current[field] = upload.fileUrl;
    docsByStudent.set(upload.entityId, current);
  }
  const uniqueUrls = [...new Set([...docsByStudent.values()].flatMap((docs) => Object.values(docs)))];
  const signed = new Map();
  await Promise.all(uniqueUrls.map(async (url) => {
    signed.set(url, await signReadUrl(url));
  }));
  const attach = (row) => {
    const docs = docsByStudent.get(row.id);
    if (!docs) return row;
    const next = { ...row };
    for (const [field, url] of Object.entries(docs)) {
      next[field] = signed.get(url) || url;
    }
    return next;
  };
  return Array.isArray(students) ? list.map(attach) : attach(list[0]);
}

function mapStudentIn(data = {}, tenantId) {
  const out = { tenantId };
  
  // Normalize dates if given as string
  if (data.dateOfBirth && typeof data.dateOfBirth === "string") {
    data.dateOfBirth = new Date(data.dateOfBirth);
  }
  if (data.dateOfIssueTC && typeof data.dateOfIssueTC === "string") {
    data.dateOfIssueTC = new Date(data.dateOfIssueTC);
  }
  
  return { ...out, ...data };
}

async function attachPickupPointId(student, tenantId) {
  if (!student?.enrollmentId) return student;
  const pickupPointId = await getEnrollmentPickupPointId(prisma, {
    tenantId,
    enrollmentId: student.enrollmentId,
  });
  return { ...student, pickupPointId };
}

/**
 * Prefer active academic year enrollment, else any active enrollment, else latest.
 * Used by staff Student Dashboard deep-links (#15).
 */
function resolveEnrollmentId(enrollments, activeAcademicYearId = null) {
  if (!Array.isArray(enrollments) || enrollments.length === 0) return null;
  if (activeAcademicYearId) {
    const forYear = enrollments.find((e) => e.academicYearId === activeAcademicYearId);
    if (forYear?.id) return forYear.id;
  }
  const active = enrollments.find((e) => e.status === "active");
  if (active?.id) return active.id;
  return enrollments[0]?.id ?? null;
}

const studentIncludeBase = {
  grade: {
    select: { id: true, gradeName: true, course: { select: { id: true, courseName: true } } },
  },
  section: { select: { id: true, sectionName: true } },
  enrollments: {
    select: { id: true, academicYearId: true, status: true, joinedAt: true },
    orderBy: [{ joinedAt: "desc" }],
  },
};

// shape response like your Sequelize include used to provide
function mapStudentOut(row, { activeAcademicYearId = null } = {}) {
  if (!row) return null;

  const base = {
    id: row.id,
    tenantId: row.tenantId,

    firstName: row.firstName,
    middleName: row.middleName,
    lastName: row.lastName,
    dateOfBirth: row.dateOfBirth,
    gender: row.gender,
    admissionNumber: row.admissionNumber ?? null,

    aadhaarNumber: row.aadhaarNumber,
    pen: row.pen,
    apaarId: row.apaarId,
    casteCategory: row.casteCategory,
    subCaste: row.subCaste,
    religion: row.religion,
    motherTongue: row.motherTongue,
    bloodGroup: row.bloodGroup,
    nationality: row.nationality,
    identificationMarks: row.identificationMarks,

    classApplyingFor: row.classApplyingFor,
    mediumOfInstruction: row.mediumOfInstruction,
    previousSchoolName: row.previousSchoolName,
    previousClassAttended: row.previousClassAttended,
    transferCertificateNo: row.transferCertificateNo,
    dateOfIssueTC: row.dateOfIssueTC,
    modeOfTransport: row.modeOfTransport,
    residentialStatus: row.residentialStatus,

    fatherName: row.fatherName,
    fatherOccupation: row.fatherOccupation,
    fatherPhone: row.fatherPhone,
    fatherAadhaar: row.fatherAadhaar,
    motherName: row.motherName,
    motherOccupation: row.motherOccupation,
    motherPhone: row.motherPhone,
    motherAadhaar: row.motherAadhaar,
    guardianName: row.guardianName,
    guardianRelation: row.guardianRelation,
    guardianContact: row.guardianContact,

    feePaymentMode: row.feePaymentMode,
    bankAccountDetails: row.bankAccountDetails,
    midDayMealEligibility: row.midDayMealEligibility,

    permanentAddress: row.permanentAddress,
    state: row.state,
    pincode: row.pincode,

    gradeId: row.gradeId,
    sectionId: row.sectionId,

    studentPassportPhoto: row.studentPassportPhoto,
    motherPassportPhoto: row.motherPassportPhoto,
    fatherPassportPhoto: row.fatherPassportPhoto,
    guardianPassportPhoto: row.guardianPassportPhoto,
    studentAadharCopy: row.studentAadharCopy,
    parentsAadharCopy: row.parentsAadharCopy,
    casteCertificateCopy: row.casteCertificateCopy,
    birthCertificateCopy: row.birthCertificateCopy,
    tcCopy: row.tcCopy,
    conductCertificateCopy: row.conductCertificateCopy,
    previousYearsMarksheetCopy: row.previousYearsMarksheetCopy,
    incomeCertificateCopy: row.incomeCertificateCopy,

    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };

  // emulate your Sequelize include aliases/attributes
  const course = row.grade?.course
    ? {
        courseId: row.grade.course.id,
        name: row.grade.course.courseName,
      }
    : null;

  const grade = row.grade
    ? {
        gradeId: row.grade.id,
        name: row.grade.gradeName,
      }
    : null;

  const section = row.section
    ? {
        sectionId: row.section.id,
        name: row.section.sectionName,
      }
    : null;

  const enrollmentId =
    row.enrollmentId ??
    resolveEnrollmentId(row.enrollments, activeAcademicYearId);

  return {
    ...base,
    course,
    grade,
    section,
    enrollmentId,
  };
}

class StudentService {
  async createStudent(data, tenantId, academicYearId = null) {
    assertStudentFormats(data, { requireFirstName: true });
    await assertStudentUniqueness(prisma, data, tenantId);
    let activeYear = null;
    
    if (!academicYearId) {
      activeYear = await prisma.academicYear.findFirst({
        where: { tenantId, status: "active" },
      });

      if (!activeYear) {
        throw new Error("No active academic year found for this tenant. Please activate an academic year first.");
      }

      academicYearId = activeYear.id;
    }

    // Parent-specific form fields that should not be written to Student table
    const parentOnlyFields = [
      "fatherEmail", "motherEmail", "guardianEmail",
      "isFatherPrimary", "isMotherPrimary", "isGuardianPrimary",
      "pickupPointId",
    ];

    const studentData = { ...data };
    for (const key of parentOnlyFields) {
      delete studentData[key];
    }

    // Auto-generate admission number if a pattern is configured and no number is provided
    if (!studentData.admissionNumber) {
      try {
        studentData.admissionNumber = await idSequenceService.generateNextId(
          tenantId,
          "admission",
          academicYearId,
          null // entityId set after creation
        );
      } catch (err) {
        console.warn("Failed to auto-generate admission number:", err.message);
        // Continue without auto-generated number — admin can set manually
      }
    }

    let result;
    try {
    result = await prisma.$transaction(async (tx) => {
      const toCreate = mapStudentIn(studentData, tenantId);
      const created = await tx.student.create({
        data: toCreate,
        include: studentIncludeBase,
      });

      const enrollment = await tx.studentEnrollment.create({
        data: {
          tenantId,
          studentId: created.id,
          academicYearId,
          gradeId: created.gradeId,
          sectionId: created.sectionId,
          status: "active",
          schoolTransportOptedIn: isSchoolTransportMode(created.modeOfTransport),
          hostelOptedIn: isHostelerStatus(created.residentialStatus),
        },
      });
      // Attach for mapStudentOut without a re-fetch
      created.enrollments = [
        {
          id: enrollment.id,
          academicYearId: enrollment.academicYearId,
          status: enrollment.status,
          joinedAt: enrollment.joinedAt,
        },
        ...(created.enrollments || []),
      ];

      // ─── Create & link parents ──────────────────────────────────────────
      const parentDefs = [
        {
          name: data.fatherName?.trim(),
          phone: data.fatherPhone?.trim(),
          email: data.fatherEmail?.trim(),
          relation: "Father",
          isPrimary: data.isFatherPrimary === true || data.isFatherPrimary === "true",
        },
        {
          name: data.motherName?.trim(),
          phone: data.motherPhone?.trim(),
          email: data.motherEmail?.trim(),
          relation: "Mother",
          isPrimary: data.isMotherPrimary === true || data.isMotherPrimary === "true",
        },
        {
          name: data.guardianName?.trim(),
          phone: data.guardianContact?.trim(),
          email: data.guardianEmail?.trim(),
          relation: data.guardianRelation?.trim() || "Guardian",
          isPrimary: data.isGuardianPrimary === true || data.isGuardianPrimary === "true",
        },
      ];

      // If no primary was explicitly set, default first available parent as primary
      const anyExplicitPrimary = parentDefs.some((p) => p.isPrimary);
      let fallbackPrimaryAssigned = false;

      for (const def of parentDefs) {
        if (!def.name) continue;

        // Upsert parent: find by tenantId + fullName, create if not found
        const existingParent = await tx.parent.findFirst({
          where: { tenantId, fullName: def.name },
        });

        let parent;
        if (existingParent) {
          // Update phone/email if newly provided and existing is empty
          const updateData = {};
          if (def.phone && !existingParent.phone) updateData.phone = def.phone;
          if (def.email && !existingParent.email) updateData.email = def.email;
          if (Object.keys(updateData).length > 0) {
            parent = await tx.parent.update({
              where: { id: existingParent.id },
              data: updateData,
            });
          } else {
            parent = existingParent;
          }
        } else {
          parent = await tx.parent.create({
            data: {
              tenantId,
              fullName: def.name,
              phone: def.phone || null,
              email: def.email || null,
              relation: def.relation,
            },
          });
        }

        // Determine isPrimary
        let isPrimary = def.isPrimary;
        if (!anyExplicitPrimary && !fallbackPrimaryAssigned) {
          isPrimary = true;
          fallbackPrimaryAssigned = true;
        }

        // Check if StudentParent link already exists
        const existingLink = await tx.studentParent.findFirst({
          where: { tenantId, studentId: created.id, parentId: parent.id },
        });

        if (!existingLink) {
          await tx.studentParent.create({
            data: {
              tenantId,
              studentId: created.id,
              parentId: parent.id,
              isPrimary,
            },
          });
        }
      }

      return created;
    });
    } catch (error) {
      if (error?.code === "P2002") {
        throw new Error(uniqueConstraintMessage(error, "A student or parent with these details already exists."));
      }
      throw error;
    }

    return mapStudentOut(result, { activeAcademicYearId: academicYearId });
  }

  async updateStudent(id, data, tenantId) {
    assertStudentFormats(data);
    await assertStudentUniqueness(prisma, data, tenantId, id);
    const existing = await prisma.student.findFirst({
      where: { id, tenantId },
    });
    if (!existing) return null;

    const toUpdate = {};
    
    // Fields that do NOT exist as columns in the Student table
    // (system fields, relations, virtual / upload-only fields, UI-only compound fields)
    const excludedFields = [
      'tenantId', 'id', 'createdAt', 'updatedAt', 'gradeId', 'sectionId',
      'grade', 'section', 'tenant', 'enrollments', 'enrollmentId', 'parents',
      'studentPassportPhoto', 'motherPassportPhoto', 'fatherPassportPhoto',
      'guardianPassportPhoto', 'studentAadharCopy', 'parentsAadharCopy',
      'casteCertificateCopy', 'birthCertificateCopy', 'tcCopy',
      'conductCertificateCopy', 'studentIDCardPhoto',
      'contactAddressStreet', 'contactAddressCity', 'contactAddressState', 'contactAddressZip',
      'academicYearId', 'courseId', 'courseName', 'gradeName', 'sectionName',
      'course', 'admissionNumber',
      // Parent-specific fields (handled separately, not Student columns)
      'fatherEmail', 'motherEmail', 'guardianEmail',
      'isFatherPrimary', 'isMotherPrimary', 'isGuardianPrimary',
      'pickupPointId', 'pickupPoint',
    ];
    
    if (data.dateOfBirth && typeof data.dateOfBirth === "string") {
      toUpdate.dateOfBirth = new Date(data.dateOfBirth);
    } else if (data.dateOfBirth) {
      toUpdate.dateOfBirth = data.dateOfBirth;
    }
    
    if (data.dateOfIssueTC && typeof data.dateOfIssueTC === "string") {
      toUpdate.dateOfIssueTC = new Date(data.dateOfIssueTC);
    } else if (data.dateOfIssueTC) {
      toUpdate.dateOfIssueTC = data.dateOfIssueTC;
    }
    
    Object.keys(data).forEach(key => {
      if (!excludedFields.includes(key)) {
        toUpdate[key] = data[key];
      }
    });

    const updated = await prisma.student.update({
      where: { id },
      data: toUpdate,
      include: studentIncludeBase,
    });

    // ─── Upsert parent records if parent fields are provided ──────────
    const hasParentData = data.fatherName?.trim() || data.motherName?.trim() || data.guardianName?.trim();
    if (hasParentData) {
      const parentDefs = [
        {
          name: data.fatherName?.trim(),
          phone: data.fatherPhone?.trim(),
          email: data.fatherEmail?.trim(),
          relation: "Father",
          isPrimary: data.isFatherPrimary === true || data.isFatherPrimary === "true",
        },
        {
          name: data.motherName?.trim(),
          phone: data.motherPhone?.trim(),
          email: data.motherEmail?.trim(),
          relation: "Mother",
          isPrimary: data.isMotherPrimary === true || data.isMotherPrimary === "true",
        },
        {
          name: data.guardianName?.trim(),
          phone: data.guardianContact?.trim(),
          email: data.guardianEmail?.trim(),
          relation: data.guardianRelation?.trim() || "Guardian",
          isPrimary: data.isGuardianPrimary === true || data.isGuardianPrimary === "true",
        },
      ];

      const anyExplicitPrimary = parentDefs.some((p) => p.isPrimary);
      let fallbackPrimaryAssigned = false;

      // Check if student already has any parent links
      const existingLinks = await prisma.studentParent.findFirst({
        where: { tenantId, studentId: id, isPrimary: true },
      });
      if (existingLinks) {
        fallbackPrimaryAssigned = true; // already has a primary, don't override
      }

      for (const def of parentDefs) {
        if (!def.name) continue;

        // Upsert parent
        const existingParent = await prisma.parent.findFirst({
          where: { tenantId, fullName: def.name },
        });

        let parent;
        if (existingParent) {
          const updateData = {};
          if (def.phone && !existingParent.phone) updateData.phone = def.phone;
          if (def.email && !existingParent.email) updateData.email = def.email;
          if (Object.keys(updateData).length > 0) {
            parent = await prisma.parent.update({
              where: { id: existingParent.id },
              data: updateData,
            });
          } else {
            parent = existingParent;
          }
        } else {
          parent = await prisma.parent.create({
            data: {
              tenantId,
              fullName: def.name,
              phone: def.phone || null,
              email: def.email || null,
              relation: def.relation,
            },
          });
        }

        // Determine isPrimary
        let isPrimary = def.isPrimary;
        if (!anyExplicitPrimary && !fallbackPrimaryAssigned) {
          isPrimary = true;
          fallbackPrimaryAssigned = true;
        }

        // Check if StudentParent link already exists
        const existingLink = await prisma.studentParent.findFirst({
          where: { tenantId, studentId: id, parentId: parent.id },
        });

        if (!existingLink) {
          await prisma.studentParent.create({
            data: {
              tenantId,
              studentId: id,
              parentId: parent.id,
              isPrimary,
            },
          });
        } else if (def.isPrimary && !existingLink.isPrimary) {
          // Update existing link to mark as primary if user explicitly chose it
          await prisma.studentParent.update({
            where: { id: existingLink.id },
            data: { isPrimary: true },
          });
        }
      }
    }

    if (Object.prototype.hasOwnProperty.call(data, "modeOfTransport")) {
      await syncEnrollmentTransportOptIn(prisma, {
        tenantId,
        studentId: id,
        optedIn: isSchoolTransportMode(data.modeOfTransport),
      });
    }
    if (Object.prototype.hasOwnProperty.call(data, "residentialStatus")) {
      await syncEnrollmentHostelOptIn(prisma, {
        tenantId,
        studentId: id,
        optedIn: isHostelerStatus(data.residentialStatus),
      });
    }
    if (Object.prototype.hasOwnProperty.call(data, "pickupPointId")) {
      const optedIn = Object.prototype.hasOwnProperty.call(data, "modeOfTransport")
        ? isSchoolTransportMode(data.modeOfTransport)
        : isSchoolTransportMode(updated.modeOfTransport);
      if (optedIn) {
        await upsertOnboardPickupAssignment(prisma, {
          tenantId,
          studentId: id,
          pickupPointId: data.pickupPointId || null,
        });
      }
    }

    const activeYear = await prisma.academicYear.findFirst({
      where: { tenantId, status: "active" },
      select: { id: true },
    });
    const mapped = mapStudentOut(updated, { activeAcademicYearId: activeYear?.id ?? null });
    return attachPickupPointId(mapped, tenantId);
  }

  async deleteStudent(id, tenantId) {
    const existing = await prisma.student.findFirst({
      where: { id, tenantId },
      include: studentIncludeBase,
    });
    if (!existing) return null;

    const libraryIssues = await prisma.libraryIssue.count({
      where: { tenantId, borrowerStudentId: id },
    });
    if (libraryIssues > 0) {
      throw new Error(
        `Cannot delete ${existing.firstName} ${existing.lastName}: ${libraryIssues} library issue(s) — mark inactive instead.`,
      );
    }

    await prisma.student.delete({ where: { id } });
    return mapStudentOut(existing);
  }

  async getStudentById(id, tenantId) {
    const [row, activeYear] = await Promise.all([
      prisma.student.findFirst({
        where: { id, tenantId },
        include: studentIncludeBase,
      }),
      prisma.academicYear.findFirst({
        where: { tenantId, status: "active" },
        select: { id: true },
      }),
    ]);
    return attachStudentDocuments(
      await attachPickupPointId(
        mapStudentOut(row, { activeAcademicYearId: activeYear?.id ?? null }),
        tenantId,
      ),
      tenantId,
    );
  }

  async getAllStudents(tenantId, filters = {}) {
    const where = { tenantId, deletedAt: null };
    if (filters.sectionId) {
      where.sectionId = filters.sectionId;
    } else if (filters.gradeId) {
      where.gradeId = filters.gradeId;
    } else if (filters.courseId) {
      where.grade = { courseId: filters.courseId };
    }

    const [rows, activeYear] = await Promise.all([
      prisma.student.findMany({
        where,
        include: studentIncludeBase,
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      }),
      prisma.academicYear.findFirst({
        where: { tenantId, status: "active" },
        select: { id: true },
      }),
    ]);
    const activeAcademicYearId = activeYear?.id ?? null;
    return attachStudentDocuments(
      rows.map((row) => mapStudentOut(row, { activeAcademicYearId })),
      tenantId,
    );
  }
}

export default new StudentService();