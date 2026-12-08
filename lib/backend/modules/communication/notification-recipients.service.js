/**
 * Resolve who should receive automated notifications for school events.
 */
import { prisma } from "../../lib/prisma.js";

class NotificationRecipientsService {
  /**
   * Parent user IDs linked to a student.
   */
  async parentsForStudent(studentId, tenantId) {
    if (!studentId || !tenantId) return [];
    const links = await prisma.studentParent.findMany({
      where: {
        tenantId,
        studentId,
        parent: { deletedAt: null, userId: { not: null } },
      },
      select: { parent: { select: { userId: true } } },
    });
    return uniqueIds(links.map((l) => l.parent?.userId).filter(Boolean));
  }

  async parentsForEnrollment(enrollmentId, tenantId) {
    if (!enrollmentId || !tenantId) return [];
    const enrollment = await prisma.studentEnrollment.findFirst({
      where: { id: enrollmentId, tenantId },
      select: { studentId: true },
    });
    if (!enrollment?.studentId) return [];
    return this.parentsForStudent(enrollment.studentId, tenantId);
  }

  /**
   * Section in-charge (class teacher) userId for a section.
   */
  async sectionInChargeUserIds(sectionId, tenantId) {
    if (!sectionId || !tenantId) return [];
    const section = await prisma.section.findFirst({
      where: { id: sectionId, tenantId },
      select: {
        sectionInChargeId: true,
        sectionInCharge: { select: { userId: true } },
      },
    });
    const userId = section?.sectionInCharge?.userId;
    return userId ? [userId] : [];
  }

  /**
   * Users holding a role whose name matches the leave approver role key.
   * Maps leave approverRole strings → roleName patterns.
   */
  async usersForApproverRole(approverRole, tenantId, context = {}) {
    if (!approverRole || !tenantId) return [];

    if (approverRole === "section_incharge") {
      let sectionId = context.sectionId;
      if (!sectionId && context.enrollmentId) {
        const enr = await prisma.studentEnrollment.findFirst({
          where: { id: context.enrollmentId, tenantId },
          select: { sectionId: true },
        });
        sectionId = enr?.sectionId;
      }
      if (sectionId) {
        return this.sectionInChargeUserIds(sectionId, tenantId);
      }
      // Fall through to role-name match if no section context
    }

    const patterns = roleNamePatterns(approverRole);
    const roles = await prisma.role.findMany({
      where: {
        tenantId,
        OR: patterns.map((p) => ({
          roleName: { contains: p, mode: "insensitive" },
        })),
      },
      select: { id: true },
    });
    if (!roles.length) return [];

    const userRoles = await prisma.userRole.findMany({
      where: {
        tenantId,
        roleId: { in: roles.map((r) => r.id) },
        user: { status: "active", deletedAt: null },
      },
      select: { userId: true },
    });
    return uniqueIds(userRoles.map((ur) => ur.userId));
  }

  /**
   * Staff leave applicant → Teacher.userId
   */
  async employeeUserId(employeeId, tenantId) {
    if (!employeeId || !tenantId) return null;
    const teacher = await prisma.teacher.findFirst({
      where: { id: employeeId, tenantId },
      select: { userId: true },
    });
    return teacher?.userId || null;
  }

  /**
   * People who care about leave outcome: parents (student) or employee user.
   */
  async leaveOutcomeRecipients(leaveRequest, tenantId) {
    if (!leaveRequest) return [];
    if (leaveRequest.applicantType === "student" && leaveRequest.studentId) {
      return this.parentsForStudent(leaveRequest.studentId, tenantId);
    }
    if (leaveRequest.applicantType === "employee" && leaveRequest.employeeId) {
      const uid = await this.employeeUserId(leaveRequest.employeeId, tenantId);
      return uid ? [uid] : [];
    }
    // Fallback: submitter
    if (leaveRequest.submittedById) return [leaveRequest.submittedById];
    return [];
  }

  /**
   * Approvers for a pending leave approval level.
   */
  async leaveApproverRecipients(leaveRequest, approverRole, tenantId) {
    let sectionId = null;
    let enrollmentId = leaveRequest.enrollmentId;
    if (enrollmentId) {
      const enr = await prisma.studentEnrollment.findFirst({
        where: { id: enrollmentId, tenantId },
        select: { sectionId: true },
      });
      sectionId = enr?.sectionId || null;
    }
    return this.usersForApproverRole(approverRole, tenantId, {
      sectionId,
      enrollmentId,
    });
  }
}

function roleNamePatterns(approverRole) {
  switch (approverRole) {
    case "section_incharge":
      return ["section in", "class teacher", "in-charge", "incharge", "class teacher"];
    case "principal":
      return ["principal", "headmaster", "head mistress", "head of school"];
    case "admin":
      return ["admin", "administrator", "school admin", "super admin"];
    case "hr":
      return ["hr", "human resource"];
    case "reporting_manager":
      return ["manager", "reporting"];
    default:
      return [approverRole.replace(/_/g, " ")];
  }
}

function uniqueIds(ids) {
  return [...new Set(ids.filter(Boolean))];
}

export const notificationRecipients = new NotificationRecipientsService();
export default notificationRecipients;
