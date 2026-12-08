import { prisma } from "../../lib/prisma.js";
import LeaveDayCalculator from "./leave-day-calculator.service.js";
import LeaveBalanceService from "./leave-balance.service.js";
import LeaveValidationService from "./leave-validation.service.js";
import {
  applyLeaveToAttendance,
  revertLeaveFromAttendance,
} from "./leave-attendance.sync.js";
import {
  notifyLeaveSubmitted,
  notifyLeaveAfterApprove,
  notifyLeaveRejected,
  notifyLeaveCancelled,
  notifyLeaveWithdrawn,
  notifyLowLeaveBalance,
} from "./leave-notifications.js";
import { notificationRecipients } from "../communication/notification-recipients.service.js";
import { ensureEmployeeForUser } from "../teachers/ensure-employee-for-user.js";

const DAY_OF_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DAY_LOOKUP = Object.fromEntries(DAY_OF_WEEK.map((day) => [day.toLowerCase(), day]));

function normalizeWorkingDays(days) {
  if (!Array.isArray(days)) return ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const seen = new Set();
  const out = [];
  for (const raw of days) {
    const mapped = DAY_LOOKUP[String(raw || "").trim().toLowerCase()];
    if (!mapped || seen.has(mapped)) continue;
    seen.add(mapped);
    out.push(mapped);
  }
  return out;
}

class LeaveService {
  // =================== Leave Categories ===================

  async createCategory(data, tenantId) {
    return prisma.leaveCategory.create({
      data: { ...data, tenantId },
    });
  }

  async getCategories(tenantId, applicantType) {
    // Student types are system defaults (not mixed with staff/employee categories)
    if (applicantType === "student") {
      const { ensureStudentLeaveCategories } = await import("./student-leave-defaults.js");
      return ensureStudentLeaveCategories(prisma, tenantId);
    }

    if (applicantType === "employee") {
      const { ensureStaffLeaveCategories } = await import("./staff-leave-defaults.js");
      return ensureStaffLeaveCategories(prisma, tenantId);
    }

    // When listing all (admin categories screen), seed both default sets
    if (!applicantType) {
      const { ensureStudentLeaveCategories } = await import("./student-leave-defaults.js");
      const { ensureStaffLeaveCategories } = await import("./staff-leave-defaults.js");
      await ensureStudentLeaveCategories(prisma, tenantId);
      await ensureStaffLeaveCategories(prisma, tenantId);
    }

    const where = { tenantId };
    if (applicantType) where.applicantType = applicantType;
    return prisma.leaveCategory.findMany({
      where,
      orderBy: [{ applicantType: "asc" }, { sortOrder: "asc" }],
    });
  }

  async getCategoryById(id, tenantId) {
    return prisma.leaveCategory.findFirst({ where: { id, tenantId } });
  }

  async updateCategory(id, data, tenantId) {
    const existing = await prisma.leaveCategory.findFirst({ where: { id, tenantId } });
    if (!existing) return null;
    return prisma.leaveCategory.update({ where: { id }, data });
  }

  async deleteCategory(id, tenantId) {
    const existing = await prisma.leaveCategory.findFirst({ where: { id, tenantId } });
    if (!existing) return null;
    return prisma.leaveCategory.delete({ where: { id } });
  }

  // =================== Leave Requests ===================

  /**
   * Fill employeeId / enrollmentId / academicYearId when the client omits them.
   * Staff apply without employeeId used to create orphan requests with no
   * overlap check or balance. Office student apply without enrollmentId
   * broke attendance sync.
   */
  async resolveApplicants(data, tenantId, userId) {
    const out = { ...data };

    if (out.applicantType === "employee") {
      if (!out.employeeId && userId) {
        const teacher = await ensureEmployeeForUser(tenantId, userId);
        if (teacher) out.employeeId = teacher.id;
      }
      if (!out.employeeId) {
        throw new Error(
          "No staff profile is linked to your account. Ask an admin to link your employee record."
        );
      }
      if (!out.academicYearId) {
        out.academicYearId = await this.resolveAcademicYearId(tenantId, {
          startDate: out.startDate,
        });
      }
    }

    if (out.applicantType === "student") {
      if (!out.studentId) {
        throw new Error("Select a student.");
      }
      if (!out.enrollmentId) {
        const enrollment = await prisma.studentEnrollment.findFirst({
          where: { tenantId, studentId: out.studentId, status: "active" },
          orderBy: { joinedAt: "desc" },
          select: { id: true, academicYearId: true },
        });
        if (!enrollment) {
          throw new Error("This student has no active enrollment.");
        }
        out.enrollmentId = enrollment.id;
        if (!out.academicYearId) out.academicYearId = enrollment.academicYearId;
      } else if (!out.academicYearId) {
        const enrollment = await prisma.studentEnrollment.findFirst({
          where: { id: out.enrollmentId, tenantId },
          select: { academicYearId: true },
        });
        if (enrollment) out.academicYearId = enrollment.academicYearId;
      }
    }

    return out;
  }

  async resolveAcademicYearId(tenantId, { enrollmentId, startDate } = {}) {
    if (enrollmentId) {
      const enrollment = await prisma.studentEnrollment.findFirst({
        where: { id: enrollmentId, tenantId },
        select: { academicYearId: true },
      });
      if (enrollment?.academicYearId) return enrollment.academicYearId;
    }
    if (startDate) {
      const key = String(startDate instanceof Date ? startDate.toISOString() : startDate).slice(0, 10);
      const covering = await prisma.academicYear.findFirst({
        where: {
          tenantId,
          startDate: { lte: new Date(`${key}T00:00:00.000Z`) },
          endDate: { gte: new Date(`${key}T00:00:00.000Z`) },
        },
        select: { id: true },
      });
      if (covering) return covering.id;
    }
    const active = await prisma.academicYear.findFirst({
      where: { tenantId, status: "active" },
      select: { id: true },
    });
    return active?.id || null;
  }

  async createRequest(data, tenantId) {
    // Calculate days
    const { calculatedDays } = await LeaveDayCalculator.calculateDays({
      tenantId,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      startFraction: data.startFraction || "full_day",
      endFraction: data.endFraction || "full_day",
      employeeId: data.employeeId,
      academicYearId: data.academicYearId,
    });

    const request = await prisma.leaveRequest.create({
      data: {
        tenantId,
        applicantType: data.applicantType,
        studentId: data.studentId || null,
        enrollmentId: data.enrollmentId || null,
        employeeId: data.employeeId || null,
        leaveCategoryId: data.leaveCategoryId,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        startFraction: data.startFraction || "full_day",
        endFraction: data.endFraction || "full_day",
        reason: data.reason,
        status: data.status || "draft",
        calculatedDays,
        supportingDocumentUrl: data.supportingDocumentUrl || null,
      },
      include: {
        leaveCategory: true,
        student: { select: { id: true, firstName: true, lastName: true } },
        employee: { select: { id: true, fullName: true, employeeCode: true } },
      },
    });

    // Create audit log
    await prisma.leaveAuditLog.create({
      data: {
        tenantId,
        leaveRequestId: request.id,
        action: "created",
        actorId: data.createdById,
        remarks: "Leave request created",
      },
    });

    return request;
  }

  async getOwnScope(userId, tenantId) {
    if (!userId) return { userId: null, teacherId: null, studentIds: [] };
    const [teacher, parent] = await Promise.all([
      prisma.teacher.findFirst({
        where: { tenantId, userId, deletedAt: null },
        select: { id: true },
      }),
      prisma.parent.findFirst({
        where: { tenantId, userId, deletedAt: null },
        select: { id: true },
      }),
    ]);
    let studentIds = [];
    if (parent) {
      const links = await prisma.studentParent.findMany({
        where: { tenantId, parentId: parent.id },
        select: { studentId: true },
      });
      studentIds = links.map((l) => l.studentId);
    }
    return { userId, teacherId: teacher?.id || null, studentIds };
  }

  ownRequestWhere(scope) {
    const or = [];
    if (scope.userId) or.push({ submittedById: scope.userId }, { createdById: scope.userId });
    if (scope.teacherId) or.push({ employeeId: scope.teacherId });
    if (scope.studentIds?.length) or.push({ studentId: { in: scope.studentIds } });
    return or.length ? { OR: or } : { id: "__none__" };
  }

  async assertCanReadRequest(request, tenantId, actor) {
    if (!request) return;
    if (actor?.canReadAll) return;
    const scope = actor?.scope || (await this.getOwnScope(actor?.userId, tenantId));
    const allowed =
      (scope.userId && (request.submittedById === scope.userId || request.createdById === scope.userId)) ||
      (scope.teacherId && request.employeeId === scope.teacherId) ||
      (scope.studentIds || []).includes(request.studentId);
    if (!allowed) {
      throw new Error("You do not have access to this leave request.");
    }
  }

  /**
   * First pending approval whose earlier levels are already approved.
   */
  async getActionableApproval(requestId, tenantId) {
    const approvals = await prisma.leaveApproval.findMany({
      where: { tenantId, leaveRequestId: requestId },
      orderBy: { level: "asc" },
    });
    for (const step of approvals) {
      if (step.status === "pending") return step;
      if (step.status !== "approved") return null;
    }
    return null;
  }

  async userCanActOnApproval(userId, tenantId, request, approval, canManage) {
    if (!userId) return false;
    if (canManage) return true;
    const allowed = await notificationRecipients.leaveApproverRecipients(
      request,
      approval.approverRole,
      tenantId
    );
    return allowed.includes(userId);
  }

  async getRequestById(id, tenantId) {
    return prisma.leaveRequest.findFirst({
      where: { id, tenantId },
      include: {
        leaveCategory: true,
        student: { select: { id: true, firstName: true, lastName: true, admissionNumber: true } },
        enrollment: {
          select: {
            id: true,
            rollNumber: true,
            grade: { select: { id: true, gradeName: true } },
            section: { select: { id: true, sectionName: true } },
          },
        },
        employee: { select: { id: true, fullName: true, employeeCode: true, employeeType: true } },
        approvals: {
          orderBy: { level: "asc" },
          include: {
            leaveRequest: { select: { id: true } },
          },
        },
        cancellations: true,
        auditLogs: { orderBy: { createdAt: "desc" } },
      },
    });
  }

  async getAllRequests(tenantId, filters = {}, actor = null) {
    const where = { tenantId, deletedAt: null };
    if (filters.applicantType) where.applicantType = filters.applicantType;
    if (filters.status) where.status = filters.status;
    if (filters.studentId) where.studentId = filters.studentId;
    if (filters.employeeId) where.employeeId = filters.employeeId;
    if (filters.leaveCategoryId) where.leaveCategoryId = filters.leaveCategoryId;
    if (filters.dateFrom || filters.dateTo) {
      where.startDate = {};
      if (filters.dateFrom) where.startDate.gte = new Date(filters.dateFrom);
      if (filters.dateTo) where.startDate.lte = new Date(filters.dateTo);
    }
    if (actor && !actor.canReadAll) {
      const scope = actor.scope || (await this.getOwnScope(actor.userId, tenantId));
      Object.assign(where, this.ownRequestWhere(scope));
    }

    return prisma.leaveRequest.findMany({
      where,
      include: {
        leaveCategory: { select: { id: true, name: true, applicantType: true } },
        student: { select: { id: true, firstName: true, lastName: true } },
        employee: { select: { id: true, fullName: true, employeeCode: true } },
        _count: { select: { approvals: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async updateRequest(id, data, tenantId) {
    const existing = await prisma.leaveRequest.findFirst({ where: { id, tenantId } });
    if (!existing) return null;

    // Only allow updates to draft requests
    if (existing.status !== "draft") {
      throw new Error("Only draft requests can be edited.");
    }

    return prisma.leaveRequest.update({
      where: { id },
      data,
    });
  }

  async submitRequest(id, submittedById, tenantId) {
    const request = await prisma.leaveRequest.findFirst({
      where: { id, tenantId },
      include: { leaveCategory: true },
    });
    if (!request) throw new Error("Leave request not found.");
    if (request.status !== "draft") throw new Error("Only draft requests can be submitted.");

    const academicYearId = await this.resolveAcademicYearId(tenantId, {
      enrollmentId: request.enrollmentId,
      startDate: request.startDate,
    });

    const validationErrors = await LeaveValidationService.validateRequest(
      {
        id: request.id,
        applicantType: request.applicantType,
        studentId: request.studentId,
        enrollmentId: request.enrollmentId,
        employeeId: request.employeeId,
        leaveCategoryId: request.leaveCategoryId,
        startDate: request.startDate,
        endDate: request.endDate,
        startFraction: request.startFraction,
        endFraction: request.endFraction,
        reason: request.reason,
        supportingDocumentUrl: request.supportingDocumentUrl,
        academicYearId,
      },
      tenantId
    );
    if (validationErrors.length) {
      throw new Error(validationErrors.join(" "));
    }

    const category = request.leaveCategory;

    // Determine status based on approval requirement
    let newStatus = "approved"; // Default for no-approval-needed

    const tenantConfig = await this.getTenantConfig(tenantId);
    if (tenantConfig?.allowLeaveWithoutApproval) {
      newStatus = "approved";
    } else if (category.applicantType === "student") {
      const mode = category.studentApprovalMode;
      if (mode && mode !== "none") {
        newStatus = "pending";
      }
    } else if (category.applicantType === "employee") {
      if (category.requiresApproval) {
        newStatus = "pending";
      }
    } else if (!category.requiresApproval) {
      newStatus = "approved";
    }

    const updated = await prisma.leaveRequest.update({
      where: { id },
      data: {
        status: newStatus,
        submittedById,
        submittedAt: new Date(),
      },
    });

    // If approval is required, create approval entries
    if (newStatus === "pending") {
      await this.createApprovalChain(id, category, tenantId);
    }

    // If auto-approved (no approval needed), handle balance + attendance
    if (newStatus === "approved") {
      await this.handleApprovalEffects(request, tenantId);
    } else if (request.applicantType === "employee" && request.employeeId) {
      // Deduct from pending for employee leave
      const academicYearIdForBalance = await this.resolveAcademicYearId(tenantId, {
        startDate: request.startDate,
      });
      if (academicYearIdForBalance && category.isPaid) {
        const balance = await LeaveBalanceService.getOrCreateBalance(
          request.employeeId,
          request.leaveCategoryId,
          academicYearIdForBalance,
          tenantId
        );
        const updatedBalance = await LeaveBalanceService.deductPending(
          balance.id,
          request.calculatedDays || 0,
          request.id,
          tenantId
        );
        try {
          await notifyLowLeaveBalance({
            tenantId,
            employeeId: request.employeeId,
            available: LeaveBalanceService.getAvailableBalance(updatedBalance),
            categoryName: category.name,
          });
        } catch {
          // non-fatal
        }
      }
    }

    await prisma.leaveAuditLog.create({
      data: {
        tenantId,
        leaveRequestId: id,
        action: "submitted",
        actorId: submittedById,
        remarks: `Status changed to ${newStatus}`,
      },
    });

    // Phase 1: notify approvers or outcome (auto-approved)
    try {
      await notifyLeaveSubmitted(id, tenantId);
    } catch {
      // non-fatal
    }

    return updated;
  }

  async createApprovalChain(requestId, category, tenantId) {
    let approverRoles = [];

    if (category.applicantType === "student") {
      // Modes configured on leave category (UI):
      // none | section_incharge | principal | admin |
      // section_incharge_then_admin | section_incharge_then_principal | principal_then_admin
      const mode = category.studentApprovalMode || "none";
      switch (mode) {
        case "section_incharge":
          approverRoles = ["section_incharge"];
          break;
        case "principal":
          approverRoles = ["principal"];
          break;
        case "admin":
          approverRoles = ["admin"];
          break;
        case "section_incharge_then_admin":
          approverRoles = ["section_incharge", "admin"];
          break;
        case "section_incharge_then_principal":
          approverRoles = ["section_incharge", "principal"];
          break;
        case "principal_then_admin":
          approverRoles = ["principal", "admin"];
          break;
        case "none":
        default:
          approverRoles = [];
          break;
      }
    } else if (category.applicantType === "employee") {
      // Default employee approval: admin when requiresApproval
      if (category.requiresApproval !== false) {
        approverRoles = ["admin"];
      }
    }

    for (let i = 0; i < approverRoles.length; i++) {
      await prisma.leaveApproval.create({
        data: {
          tenantId,
          leaveRequestId: requestId,
          level: i + 1,
          approverRole: approverRoles[i],
          status: "pending",
        },
      });
    }
  }

  async approveRequest(requestId, level, approverId, remarks, tenantId, actor = {}) {
    const request = await prisma.leaveRequest.findFirst({
      where: { id: requestId, tenantId },
      include: { leaveCategory: true },
    });
    if (!request) throw new Error("Request not found.");

    const approval = await this.getActionableApproval(requestId, tenantId);
    if (!approval) throw new Error("No pending approval step for this request.");
    if (level && Number(level) !== approval.level) {
      throw new Error(`This request is waiting on level ${approval.level}, not level ${level}.`);
    }

    const allowed = await this.userCanActOnApproval(
      approverId,
      tenantId,
      request,
      approval,
      !!actor.canManage
    );
    if (!allowed) {
      throw new Error("You are not the assigned approver for this step.");
    }

    const now = new Date();
    await prisma.leaveApproval.update({
      where: { id: approval.id },
      data: { status: "approved", approverId, remarks, decidedAt: now },
    });

    // Check if all levels are approved
    const allApprovals = await prisma.leaveApproval.findMany({
      where: { tenantId, leaveRequestId: requestId },
    });

    const allApproved = allApprovals.every((a) => a.status === "approved");
    const nextPending = allApprovals.find((a) => a.status === "pending");

    if (allApproved) {
      await prisma.leaveRequest.update({
        where: { id: requestId },
        data: { status: "approved" },
      });

      await this.handleApprovalEffects(request, tenantId);

      await prisma.leaveAuditLog.create({
        data: {
          tenantId,
          leaveRequestId: requestId,
          action: "approved",
          actorId: approverId,
          remarks: remarks || "All approvals completed",
        },
      });
    } else if (nextPending) {
      await prisma.leaveRequest.update({
        where: { id: requestId },
        data: { status: "partially_approved" },
      });
    }

    // Phase 1: next-level approvers or final approved
    try {
      await notifyLeaveAfterApprove(requestId, tenantId, { allApproved, nextPending });
    } catch {
      // non-fatal
    }

    return { allApproved, nextPending };
  }

  async rejectRequest(requestId, level, approverId, remarks, tenantId, actor = {}) {
    const requestForAuth = await prisma.leaveRequest.findFirst({
      where: { id: requestId, tenantId },
      include: { leaveCategory: true },
    });
    if (!requestForAuth) throw new Error("Request not found.");

    const approval = await this.getActionableApproval(requestId, tenantId);
    if (!approval) throw new Error("No pending approval step for this request.");
    if (level && Number(level) !== approval.level) {
      throw new Error(`This request is waiting on level ${approval.level}, not level ${level}.`);
    }

    const allowed = await this.userCanActOnApproval(
      approverId,
      tenantId,
      requestForAuth,
      approval,
      !!actor.canManage
    );
    if (!allowed) {
      throw new Error("You are not the assigned approver for this step.");
    }

    await prisma.leaveApproval.update({
      where: { id: approval.id },
      data: { status: "rejected", approverId, remarks, decidedAt: new Date() },
    });

    await prisma.leaveRequest.update({
      where: { id: requestId },
      data: { status: "rejected" },
    });

    // Restore balance if employee
    const request = await prisma.leaveRequest.findFirst({
      where: { id: requestId, tenantId },
      include: { leaveCategory: true },
    });

    if (request && request.applicantType === "employee" && request.employeeId && request.leaveCategory.isPaid) {
      const academicYearId = await this.resolveAcademicYearId(tenantId, {
        startDate: request.startDate,
      });
      if (academicYearId) {
        const balance = await LeaveBalanceService.getOrCreateBalance(
          request.employeeId,
          request.leaveCategoryId,
          academicYearId,
          tenantId
        );
        await LeaveBalanceService.restorePending(
          balance.id,
          request.calculatedDays || 0,
          request.id,
          tenantId
        );
      }
    }

    await prisma.leaveAuditLog.create({
      data: {
        tenantId,
        leaveRequestId: requestId,
        action: "rejected",
        actorId: approverId,
        remarks: remarks || "Request rejected",
      },
    });

    try {
      await notifyLeaveRejected(requestId, tenantId, remarks);
    } catch {
      // non-fatal
    }

    return true;
  }

  async withdrawRequest(requestId, reason, actorId, tenantId) {
    const request = await prisma.leaveRequest.findFirst({
      where: { id: requestId, tenantId },
      include: { leaveCategory: true },
    });
    if (!request) throw new Error("Request not found.");
    if (!["pending", "partially_approved"].includes(request.status)) {
      throw new Error("Only pending requests can be withdrawn.");
    }

    const updated = await prisma.leaveRequest.update({
      where: { id: requestId },
      data: {
        status: "withdrawn",
        withdrawnAt: new Date(),
        withdrawnReason: reason,
      },
    });

    // Restore balance
    if (request.applicantType === "employee" && request.employeeId && request.leaveCategory.isPaid) {
      const academicYearId = await this.resolveAcademicYearId(tenantId, {
        startDate: request.startDate,
      });
      if (academicYearId) {
        const balance = await LeaveBalanceService.getOrCreateBalance(
          request.employeeId,
          request.leaveCategoryId,
          academicYearId,
          tenantId
        );
        await LeaveBalanceService.restorePending(
          balance.id,
          request.calculatedDays || 0,
          request.id,
          tenantId
        );
      }
    }

    await prisma.leaveAuditLog.create({
      data: {
        tenantId,
        leaveRequestId: requestId,
        action: "withdrawn",
        actorId,
        remarks: reason || "Withdrawn by applicant",
      },
    });

    try {
      await notifyLeaveWithdrawn(requestId, tenantId, reason);
    } catch {
      // non-fatal
    }

    return updated;
  }

  async cancelRequest(requestId, reason, requestedById, tenantId) {
    const request = await prisma.leaveRequest.findFirst({
      where: { id: requestId, tenantId },
      include: { leaveCategory: true },
    });
    if (!request) throw new Error("Request not found.");
    if (request.status !== "approved") throw new Error("Only approved requests can be cancelled.");

    // Create cancellation record
    await prisma.leaveCancellation.create({
      data: {
        tenantId,
        leaveRequestId: requestId,
        requestedById,
        reason,
        status: "approved",
        decidedAt: new Date(),
      },
    });

    const updated = await prisma.leaveRequest.update({
      where: { id: requestId },
      data: { status: "cancelled" },
    });

    // Restore balance for employee
    if (request.applicantType === "employee" && request.employeeId && request.leaveCategory.isPaid) {
      const academicYearId = await this.resolveAcademicYearId(tenantId, {
        startDate: request.startDate,
      });
      if (academicYearId) {
        const balance = await LeaveBalanceService.getOrCreateBalance(
          request.employeeId,
          request.leaveCategoryId,
          academicYearId,
          tenantId
        );
        await LeaveBalanceService.restoreOnCancel(
          balance.id,
          request.calculatedDays || 0,
          request.id,
          tenantId
        );
      }
    }

    // Revert attendance marks written by this leave (student)
    if (request.applicantType === "student") {
      await this.revertAttendanceMarks(request, tenantId);
    }

    await prisma.leaveAuditLog.create({
      data: {
        tenantId,
        leaveRequestId: requestId,
        action: "cancelled",
        actorId: requestedById,
        remarks: reason || "Cancelled",
      },
    });

    try {
      await notifyLeaveCancelled(requestId, tenantId, reason);
    } catch {
      // non-fatal
    }

    return updated;
  }

  async handleApprovalEffects(request, tenantId) {
    // Employee balance: move pending to used
    if (request.applicantType === "employee" && request.employeeId) {
      const academicYearId = await this.resolveAcademicYearId(tenantId, {
        startDate: request.startDate,
      });
      if (academicYearId && request.leaveCategory?.isPaid) {
        const balance = await LeaveBalanceService.getOrCreateBalance(
          request.employeeId,
          request.leaveCategoryId,
          academicYearId,
          tenantId
        );
        await LeaveBalanceService.confirmApproved(
          balance.id,
          request.calculatedDays || 0,
          request.id,
          tenantId
        );
      }

      // Loss of pay tracking
      if (!request.leaveCategory?.isPaid) {
        await prisma.employeeLeaveLossOfPay.create({
          data: {
            tenantId,
            leaveRequestId: request.id,
            employeeId: request.employeeId,
            days: request.calculatedDays || 0,
            status: "pending",
          },
        });
      }
    }

    // Student attendance: create/update leave marks on existing sessions
    if (request.applicantType === "student") {
      await this.updateAttendanceMarks(request, tenantId);
    }
  }

  async updateAttendanceMarks(request, tenantId) {
    return applyLeaveToAttendance(request, tenantId);
  }

  async revertAttendanceMarks(request, tenantId) {
    return revertLeaveFromAttendance(request, tenantId);
  }

  // =================== Tenant Configuration ===================

  async getTenantConfig(tenantId) {
    let config = await prisma.tenantLeaveConfiguration.findUnique({
      where: { tenantId },
    });
    if (!config) {
      config = await prisma.tenantLeaveConfiguration.create({
        data: {
          tenantId,
          workingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        },
      });
    }
    return {
      ...config,
      workingDays: normalizeWorkingDays(config.workingDays),
    };
  }

  async updateTenantConfig(tenantId, data) {
    const payload = { ...data };
    if (payload.workingDays !== undefined) {
      payload.workingDays = normalizeWorkingDays(payload.workingDays);
    }
    const config = await prisma.tenantLeaveConfiguration.upsert({
      where: { tenantId },
      update: payload,
      create: { tenantId, ...payload },
    });
    return {
      ...config,
      workingDays: normalizeWorkingDays(config.workingDays),
    };
  }

  // =================== Reports ===================

  async getCalendar(tenantId, dateFrom, dateTo) {
    return prisma.leaveRequest.findMany({
      where: {
        tenantId,
        deletedAt: null,
        status: { in: ["approved", "pending"] },
        startDate: { lte: new Date(dateTo || new Date()) },
        endDate: { gte: new Date(dateFrom || new Date()) },
      },
      include: {
        leaveCategory: { select: { id: true, name: true } },
        employee: { select: { id: true, fullName: true, employeeCode: true } },
        student: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async getSummary(tenantId, academicYearId) {
    const where = { tenantId };

    const [totalRequests, pendingRequests, approvedRequests, rejectedRequests] = await Promise.all([
      prisma.leaveRequest.count({ where }),
      prisma.leaveRequest.count({ where: { ...where, status: "pending" } }),
      prisma.leaveRequest.count({ where: { ...where, status: "approved" } }),
      prisma.leaveRequest.count({ where: { ...where, status: "rejected" } }),
    ]);

    return {
      totalRequests,
      pendingRequests,
      approvedRequests,
      rejectedRequests,
    };
  }

  // =================== Pending Approvals ===================

  async getPendingApprovals(approverId, tenantId, actor = {}) {
    const pending = await prisma.leaveApproval.findMany({
      where: {
        tenantId,
        status: "pending",
        leaveRequest: { status: { in: ["pending", "partially_approved"] } },
      },
      include: {
        leaveRequest: {
          include: {
            leaveCategory: true,
            employee: { select: { id: true, fullName: true, employeeCode: true } },
            student: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const actionable = [];
    for (const step of pending) {
      const current = await this.getActionableApproval(step.leaveRequestId, tenantId);
      if (!current || current.id !== step.id) continue;
      const allowed = await this.userCanActOnApproval(
        approverId,
        tenantId,
        step.leaveRequest,
        step,
        !!actor.canManage
      );
      if (allowed) actionable.push(step);
    }
    return actionable;
  }
}

export default new LeaveService();