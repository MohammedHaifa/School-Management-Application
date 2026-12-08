import { prisma } from "../../lib/prisma.js";
import { optionalValidPhone, requireValidPersonName } from "../../utils/format-validation.js";

function mapVisitorPurposeOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    description: row.description || null,
    requiresApproval: row.requiresApproval,
    approvalFrom: row.approvalFrom,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const visitorInclude = {
  parent: { select: { fullName: true, phone: true } },
  purpose: { select: { name: true, requiresApproval: true, approvalFrom: true } },
  pointOfContact: { select: { id: true, fullName: true, userId: true } },
  approvedBy: { select: { fullName: true } },
  students: {
    include: {
      student: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          admissionNumber: true,
          grade: { select: { gradeName: true } },
          section: { select: { sectionName: true } },
        },
      },
    },
  },
};

function mapVisitorStudents(row) {
  return (row.students || [])
    .map((link) => {
      const s = link.student;
      if (!s) return null;
      return {
        id: s.id,
        firstName: s.firstName,
        lastName: s.lastName,
        admissionNumber: s.admissionNumber || null,
        gradeName: s.grade?.gradeName || null,
        sectionName: s.section?.sectionName || null,
      };
    })
    .filter(Boolean);
}

function mapVisitorOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    visitorType: row.visitorType,
    parentId: row.parentId,
    parentName: row.parent?.fullName || null,
    visitorName: row.visitorName,
    visitorPhone: row.visitorPhone || row.parent?.phone || null,
    visitorEmail: row.visitorEmail,
    purposeId: row.purposeId,
    purposeName: row.purpose?.name || null,
    purposeRequiresApproval: row.purpose?.requiresApproval ?? false,
    purposeApprovalFrom: row.purpose?.approvalFrom || null,
    description: row.description,
    pointOfContactId: row.pointOfContactId,
    pointOfContactName: row.pointOfContact?.fullName || null,
    students: mapVisitorStudents(row),
    approvalStatus: row.approvalStatus,
    approvedById: row.approvedById,
    approvedByName: row.approvedBy?.fullName || null,
    approvedAt: row.approvedAt,
    rejectionReason: row.rejectionReason,
    expectedAt: row.expectedAt,
    checkInTime: row.checkInTime,
    checkOutTime: row.checkOutTime,
    status: row.status,
    createdById: row.createdById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const HEADMASTER_ROLE_NAMES = ["Principal", "Head Master", "Headmaster", "School Admin"];

function uniqueIds(ids) {
  return [...new Set((ids || []).filter(Boolean))];
}

async function userIdsWithRoleNames(tenantId, names) {
  const roles = await prisma.role.findMany({
    where: { tenantId, roleName: { in: names } },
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

async function userIdsWithPermission(tenantId, code) {
  const perm = await prisma.permission.findFirst({ where: { code }, select: { id: true } });
  const roleIds = [];
  if (perm) {
    const rolePerms = await prisma.rolePermission.findMany({
      where: { tenantId, permissionId: perm.id },
      select: { roleId: true },
    });
    roleIds.push(...rolePerms.map((r) => r.roleId));
  }
  const superRoles = await prisma.role.findMany({
    where: { tenantId, roleName: "School Admin" },
    select: { id: true },
  });
  roleIds.push(...superRoles.map((r) => r.id));
  const ids = uniqueIds(roleIds);
  if (!ids.length) return [];
  const userRoles = await prisma.userRole.findMany({
    where: {
      tenantId,
      roleId: { in: ids },
      user: { status: "active", deletedAt: null },
    },
    select: { userId: true },
  });
  return uniqueIds(userRoles.map((ur) => ur.userId));
}

async function loadApproverContext(userId, tenantId) {
  if (!userId) return { userId: null, isHeadmaster: false, isSuper: false };
  const user = await prisma.user.findFirst({
    where: { id: userId, tenantId },
    include: { userRoles: { include: { role: { select: { roleName: true } } } } },
  });
  const names = (user?.userRoles || []).map((ur) => ur.role?.roleName).filter(Boolean);
  return {
    userId,
    isHeadmaster: names.some((n) => HEADMASTER_ROLE_NAMES.includes(n)),
    isSuper: names.includes("School Admin"),
  };
}

function visitorCanBeApprovedBy(visitor, ctx) {
  if (!ctx?.userId) return false;
  if (visitor.approvalStatus !== "pending") return false;
  if (ctx.isSuper) return true;
  const from = visitor.purpose?.approvalFrom || "admin";
  if (from === "admin") return true;
  if (from === "headmaster") return ctx.isHeadmaster;
  if (from === "point_of_contact") {
    const host = visitor.pointOfContact;
    return Boolean(host && (host.userId === ctx.userId || host.id === ctx.userId));
  }
  return false;
}

async function assertCanApprove(visitor, userId, tenantId) {
  const ctx = await loadApproverContext(userId, tenantId);
  if (visitorCanBeApprovedBy(visitor, ctx)) return;
  const from = visitor.purpose?.approvalFrom || "admin";
  if (from === "headmaster") {
    throw new Error("Only the principal or school admin can approve this visit.");
  }
  if (from === "point_of_contact") {
    throw new Error("Only the point of contact can approve this visit.");
  }
  throw new Error("You are not allowed to approve this visit.");
}

async function resolveApprovalRecipientIds(purpose, pointOfContactId, tenantId) {
  const from = purpose?.approvalFrom || "admin";
  if (from === "point_of_contact" && pointOfContactId) {
    const host = await prisma.teacher.findFirst({
      where: { id: pointOfContactId, tenantId },
      select: { userId: true },
    });
    return host?.userId ? [host.userId] : [];
  }
  if (from === "headmaster") {
    return userIdsWithRoleNames(tenantId, HEADMASTER_ROLE_NAMES);
  }
  return userIdsWithPermission(tenantId, "visitors:approve");
}

async function writeVisitorNotifications({ tenantId, visitorId, type, message, userIds }) {
  const ids = uniqueIds(userIds);
  if (!ids.length) {
    await prisma.visitorNotification.create({
      data: { tenantId, visitorId, type, message },
    });
    return;
  }
  await prisma.visitorNotification.createMany({
    data: ids.map((sentToId) => ({ tenantId, visitorId, sentToId, type, message })),
  });
}

async function dispatchVisitorEvent({ event, tenantId, visitorId, userIds, payload }) {
  try {
    const { notificationDispatch } = await import(
      "../communication/notification-dispatch.service.js"
    );
    await notificationDispatch.notify({
      module: "visitor",
      event,
      tenantId,
      userIds: uniqueIds(userIds),
      entityType: "visitor",
      entityId: visitorId,
      payload,
    });
  } catch {
    // non-fatal
  }
}

function visitorEventPayload(visitor) {
  return {
    visitorName: visitor.visitorName || visitor.parent?.fullName || "A visitor",
    purposeLabel: visitor.purpose?.name ? ` (${visitor.purpose.name})` : "",
    hostName: visitor.pointOfContact?.fullName || "",
  };
}

function withCanApprove(row, ctx) {
  const out = mapVisitorOut(row);
  out.canApprove = visitorCanBeApprovedBy(row, ctx);
  return out;
}

function canCheckInVisitor(visitor) {
  if (visitor.status !== "scheduled" && visitor.status !== "checked_out") return false;
  return visitor.approvalStatus === "approved" || visitor.approvalStatus === "not_required";
}

function mapNotificationOut(row) {
  if (!row) return null;
  return {
    id: row.id,
    tenantId: row.tenantId,
    visitorId: row.visitorId,
    sentToId: row.sentToId,
    type: row.type,
    message: row.message,
    isRead: row.isRead,
    readAt: row.readAt,
    createdAt: row.createdAt,
  };
}

class VisitorsService {
  // ==================== VISITOR PURPOSES ====================

  async createPurpose(data, tenantId) {
    if (!data?.name) throw new Error("Purpose name is required.");
    const existing = await prisma.visitorPurpose.findFirst({
      where: { tenantId, name: data.name },
    });
    if (existing) throw new Error("A purpose with this name already exists.");
    const row = await prisma.visitorPurpose.create({
      data: {
        tenantId,
        name: data.name,
        description: data.description || null,
        requiresApproval: data.requiresApproval ?? false,
        approvalFrom: data.approvalFrom ?? "admin",
        isActive: data.isActive ?? true,
        sortOrder: data.sortOrder ?? 0,
        createdById: data.createdById,
      },
    });
    return mapVisitorPurposeOut(row);
  }

  async getAllPurposes(tenantId) {
    const rows = await prisma.visitorPurpose.findMany({
      where: { tenantId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return rows.map(mapVisitorPurposeOut);
  }

  async getPurposeById(id, tenantId) {
    const row = await prisma.visitorPurpose.findFirst({ where: { id, tenantId } });
    return mapVisitorPurposeOut(row);
  }

  async updatePurpose(id, data, tenantId) {
    const existing = await prisma.visitorPurpose.findFirst({ where: { id, tenantId } });
    if (!existing) return null;
    const updateData = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description || null;
    if (data.requiresApproval !== undefined) updateData.requiresApproval = data.requiresApproval;
    if (data.approvalFrom !== undefined) updateData.approvalFrom = data.approvalFrom;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;
    await prisma.visitorPurpose.update({ where: { id }, data: updateData });
    return this.getPurposeById(id, tenantId);
  }

  async deletePurpose(id, tenantId) {
    const existing = await prisma.visitorPurpose.findFirst({ where: { id, tenantId } });
    if (!existing) return null;
    const visitorCount = await prisma.visitor.count({ where: { purposeId: id, tenantId } });
    if (visitorCount > 0) throw new Error("Cannot delete purpose that has existing visitors.");
    await prisma.visitorPurpose.delete({ where: { id } });
    return mapVisitorPurposeOut(existing);
  }

  // ==================== VISITORS ====================

  async createVisitor(data, tenantId) {
    if (!data.purposeId) throw new Error("Purpose is required.");
    const purpose = await prisma.visitorPurpose.findFirst({
      where: { id: data.purposeId, tenantId },
    });
    if (!purpose) throw new Error("Purpose not found.");

    const visitorType = data.visitorType || "non_registered";
    if (visitorType === "non_registered") {
      requireValidPersonName(data.visitorName, "Visitor name");
      optionalValidPhone(data.visitorPhone, "Visitor phone");
    }
    if (visitorType === "registered" && !data.parentId) {
      throw new Error("Parent is required for a registered visitor.");
    }
    if (purpose.approvalFrom === "point_of_contact" && !data.pointOfContactId) {
      throw new Error("Point of contact is required for this purpose.");
    }

    let studentIds = Array.isArray(data.studentIds)
      ? [...new Set(data.studentIds.filter(Boolean))]
      : [];
    if (visitorType === "registered" && studentIds.length) {
      const linked = await prisma.studentParent.findMany({
        where: { tenantId, parentId: data.parentId, studentId: { in: studentIds } },
        select: { studentId: true },
      });
      const allowed = new Set(linked.map((r) => r.studentId));
      studentIds = studentIds.filter((id) => allowed.has(id));
    } else if (visitorType !== "registered") {
      studentIds = [];
    }

    const createData = {
      tenantId,
      visitorType,
      parentId: data.parentId || null,
      visitorName: data.visitorName || null,
      visitorPhone: data.visitorPhone || null,
      visitorEmail: data.visitorEmail || null,
      purposeId: data.purposeId,
      description: data.description || null,
      pointOfContactId: data.pointOfContactId || null,
      approvalStatus: purpose.requiresApproval ? "pending" : "not_required",
      status: "scheduled",
      expectedAt: data.expectedAt ? new Date(data.expectedAt) : new Date(),
      createdById: data.createdById || null,
    };

    const row = await prisma.visitor.create({
      data: {
        ...createData,
        students: studentIds.length
          ? { create: studentIds.map((studentId) => ({ studentId })) }
          : undefined,
      },
      include: visitorInclude,
    });

    const displayName = data.visitorName || "A parent";
    if (purpose.requiresApproval) {
      const recipients = await resolveApprovalRecipientIds(
        purpose,
        data.pointOfContactId,
        tenantId
      );
      await writeVisitorNotifications({
        tenantId,
        visitorId: row.id,
        type: "approval_request",
        message: `${displayName} requires approval for ${purpose.name}`,
        userIds: recipients,
      });
      await dispatchVisitorEvent({
        event: "approval_required",
        tenantId,
        visitorId: row.id,
        userIds: recipients,
        payload: visitorEventPayload(row),
      });
    } else {
      const reception = await userIdsWithPermission(tenantId, "visitors:check-in");
      await writeVisitorNotifications({
        tenantId,
        visitorId: row.id,
        type: "reception",
        message: `New visitor registered for: ${purpose.name}`,
        userIds: reception,
      });
    }

    return mapVisitorOut(row);
  }

  async getAllVisitors(tenantId, filters = {}, userId) {
    const where = { tenantId };
    if (filters.visitorType) where.visitorType = filters.visitorType;
    if (filters.approvalStatus) where.approvalStatus = filters.approvalStatus;
    if (filters.status) where.status = filters.status;
    if (filters.purposeId) where.purposeId = filters.purposeId;
    if (filters.pointOfContactId) where.pointOfContactId = filters.pointOfContactId;
    if (filters.date) {
      const day = String(filters.date).slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(day)) {
        const start = new Date(`${day}T00:00:00`);
        const end = new Date(`${day}T23:59:59.999`);
        where.OR = [
          { expectedAt: { gte: start, lte: end } },
          { expectedAt: null, createdAt: { gte: start, lte: end } },
        ];
      }
    }

    const rows = await prisma.visitor.findMany({
      where,
      include: visitorInclude,
      orderBy: [{ createdAt: "desc" }],
    });
    const ctx = await loadApproverContext(userId, tenantId);
    return rows.map((row) => withCanApprove(row, ctx));
  }

  async getActiveVisitors(tenantId, userId) {
    const rows = await prisma.visitor.findMany({
      where: { tenantId, status: "checked_in" },
      include: visitorInclude,
      orderBy: [{ checkInTime: "desc" }],
    });
    const ctx = await loadApproverContext(userId, tenantId);
    return rows.map((row) => withCanApprove(row, ctx));
  }

  async getVisitorById(id, tenantId, userId) {
    const row = await prisma.visitor.findFirst({
      where: { id, tenantId },
      include: { ...visitorInclude, notifications: true },
    });
    if (!row) return null;
    const ctx = await loadApproverContext(userId, tenantId);
    const out = withCanApprove(row, ctx);
    out.notifications = row.notifications.map(mapNotificationOut);
    return out;
  }

  async checkIn(id, tenantId, userId) {
    const visitor = await prisma.visitor.findFirst({
      where: { id, tenantId },
      include: {
        pointOfContact: { select: { id: true, userId: true, fullName: true } },
        purpose: { select: { name: true } },
      },
    });
    if (!visitor) throw new Error("Visitor not found.");
    if (!canCheckInVisitor(visitor)) {
      if (visitor.approvalStatus === "pending") {
        throw new Error("Approve this visit before check-in.");
      }
      if (visitor.approvalStatus === "rejected") {
        throw new Error("This visit was rejected and cannot be checked in.");
      }
      throw new Error("Visitor is not in a check-in-able state.");
    }
    await prisma.visitor.update({
      where: { id },
      data: { checkInTime: new Date(), status: "checked_in" },
    });

    // Phase 3 backlog: notify point of contact (if linked user)
    try {
      const hostUserId = visitor.pointOfContact?.userId;
      if (hostUserId) {
        const { notificationDispatch } = await import(
          "../communication/notification-dispatch.service.js"
        );
        const purpose = visitor.purpose?.name;
        await notificationDispatch.notify({
          module: "visitor",
          event: "visitor_arrived",
          tenantId,
          userIds: [hostUserId],
          entityType: "visitor",
          entityId: id,
          payload: {
            visitorName: visitor.visitorName || "A visitor",
            purposeLabel: purpose ? ` (${purpose})` : "",
            hostName: visitor.pointOfContact?.fullName || "",
          },
        });
      }
    } catch {
      // non-fatal
    }

    return this.getVisitorById(id, tenantId);
  }

  async checkOut(id, tenantId, userId) {
    const visitor = await prisma.visitor.findFirst({ where: { id, tenantId } });
    if (!visitor) throw new Error("Visitor not found.");
    if (visitor.status !== "checked_in") {
      throw new Error("Visitor has not checked in yet.");
    }
    await prisma.visitor.update({
      where: { id },
      data: { checkOutTime: new Date(), status: "checked_out" },
    });
    return this.getVisitorById(id, tenantId);
  }

  async approve(id, tenantId, userId) {
    const visitor = await prisma.visitor.findFirst({
      where: { id, tenantId },
      include: {
        purpose: { select: { name: true, approvalFrom: true } },
        pointOfContact: { select: { id: true, userId: true } },
      },
    });
    if (!visitor) throw new Error("Visitor not found.");
    if (visitor.approvalStatus !== "pending") {
      throw new Error("Visitor is not pending approval.");
    }
    await assertCanApprove(visitor, userId, tenantId);
    const row = await prisma.visitor.update({
      where: { id },
      data: { approvalStatus: "approved", approvedById: userId, approvedAt: new Date() },
      include: visitorInclude,
    });
    const reception = await userIdsWithPermission(tenantId, "visitors:check-in");
    await writeVisitorNotifications({
      tenantId,
      visitorId: id,
      type: "reception",
      message: "Visitor approved. Please allow entry.",
      userIds: reception,
    });
    await dispatchVisitorEvent({
      event: "visitor_approved",
      tenantId,
      visitorId: id,
      userIds: reception,
      payload: visitorEventPayload(row),
    });
    return mapVisitorOut(row);
  }

  async reject(id, reason, tenantId, userId) {
    const visitor = await prisma.visitor.findFirst({
      where: { id, tenantId },
      include: {
        purpose: { select: { name: true, approvalFrom: true } },
        pointOfContact: { select: { id: true, userId: true } },
      },
    });
    if (!visitor) throw new Error("Visitor not found.");
    if (visitor.approvalStatus !== "pending") {
      throw new Error("Visitor is not pending approval.");
    }
    await assertCanApprove(visitor, userId, tenantId);
    const row = await prisma.visitor.update({
      where: { id },
      data: {
        approvalStatus: "rejected",
        approvedById: userId,
        approvedAt: new Date(),
        rejectionReason: reason || null,
      },
      include: visitorInclude,
    });
    // Notify reception of rejection
    const reception = await userIdsWithPermission(tenantId, "visitors:check-in");
    await writeVisitorNotifications({
      tenantId,
      visitorId: id,
      type: "reception",
      message: `Visitor rejected. Reason: ${reason || "Not specified"}`,
      userIds: reception,
    });
    await dispatchVisitorEvent({
      event: "visitor_rejected",
      tenantId,
      visitorId: id,
      userIds: reception,
      payload: {
        ...visitorEventPayload(row),
        remarksSuffix: reason ? ` Reason: ${reason}` : "",
      },
    });
    return mapVisitorOut(row);
  }

  async cancel(id, tenantId) {
    const visitor = await prisma.visitor.findFirst({ where: { id, tenantId } });
    if (!visitor) throw new Error("Visitor not found.");
    await prisma.visitor.update({
      where: { id },
      data: { status: "cancelled" },
    });
    return this.getVisitorById(id, tenantId);
  }

  // ==================== NOTIFICATIONS ====================

  async getNotifications(tenantId, filters = {}, userId) {
    const where = { tenantId };
    if (filters.isRead !== undefined) where.isRead = filters.isRead;
    if (filters.type) where.type = filters.type;
    if (filters.visitorId) where.visitorId = filters.visitorId;
    const ctx = await loadApproverContext(userId, tenantId);
    if (userId && !ctx.isSuper) {
      where.OR = [{ sentToId: userId }, { sentToId: null }];
    }

    const rows = await prisma.visitorNotification.findMany({
      where,
      include: {
        sentTo: { select: { fullName: true } },
      },
      orderBy: [{ createdAt: "desc" }],
    });
    return rows.map(mapNotificationOut);
  }

  async markNotificationRead(id, tenantId) {
    const existing = await prisma.visitorNotification.findFirst({ where: { id, tenantId } });
    if (!existing) return null;
    await prisma.visitorNotification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });
    const row = await prisma.visitorNotification.findFirst({ where: { id, tenantId } });
    return mapNotificationOut(row);
  }
}

export default new VisitorsService();