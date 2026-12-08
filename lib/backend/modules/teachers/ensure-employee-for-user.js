import { prisma } from "../../lib/prisma.js";

/**
 * Every tenant user who uses attendance/leave needs a Teacher (employee) row.
 * School Admin is created as a User + role only, so we create the employee
 * profile on first use if it is missing.
 */
export async function ensureEmployeeForUser(tenantId, userId) {
  if (!tenantId || !userId) return null;

  const existing = await prisma.teacher.findFirst({
    where: { tenantId, userId, deletedAt: null },
  });
  if (existing) {
    if (existing.status !== "active") {
      return prisma.teacher.update({
        where: { id: existing.id },
        data: { status: "active" },
      });
    }
    return existing;
  }

  const user = await prisma.user.findFirst({
    where: { id: userId, tenantId },
    select: { id: true, fullName: true, email: true, phone: true },
  });
  if (!user) return null;

  let employeeCode = `ADM-${String(user.id).replace(/-/g, "").slice(0, 8).toUpperCase()}`;
  const clash = await prisma.teacher.findFirst({
    where: { tenantId, employeeCode },
    select: { id: true },
  });
  if (clash) {
    employeeCode = `ADM-${Date.now().toString(36).toUpperCase()}`;
  }

  return prisma.teacher.create({
    data: {
      tenantId,
      userId: user.id,
      fullName: user.fullName || "School Admin",
      email: user.email || null,
      phone: user.phone || null,
      employeeType: "admin",
      employeeCode,
      status: "active",
      isRegistered: true,
    },
  });
}
