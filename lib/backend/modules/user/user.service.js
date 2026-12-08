import bcrypt from "bcryptjs";
import { prisma } from "../../lib/prisma.js";
import { Prisma } from "@prisma/client";
import { generateOTP } from "../../utils/otpUtils.js";
import { sendSMS } from "../../utils/smsService.js";
import { fillSmsTemplate } from "../communication/sms-templates.js";
import AuthService from "../auth/auth.service.js";
import {
  optionalValidPhone,
  requireValidEmail,
  requireValidPassword,
  requireValidPersonName,
  requireValidOtp,
  requireValidPhone,
} from "../../utils/format-validation.js";
import { assertUserUniqueness, uniqueConstraintMessage } from "../../utils/uniqueness.js";
import { isActingUserEmail, visibleSchoolUser } from "../corporates/corporate-access.js";

const userSelect = {
  id: true,
  email: true,
  userType: true,
  tenantId: true,
  fullName: true,
  phone: true,
  permVersion: true,
  otp: true,
  isFirstLogin: true,
  createdAt: true,
  updatedAt: true,
  userRoles: {
    select: {
      roleId: true,
      role: { select: { id: true, roleName: true } },
    },
  },
  teacher: {
    select: { id: true, fullName: true, employeeCode: true, employeeType: true },
  },
};

/**
 * Normalize Prisma user row for the frontend.
 * Edit forms bind checkboxes to `roleIds` — not nested `userRoles`.
 */
async function assertNotCorporateActingAccount(userId) {
  const row = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, corporateActingUser: { select: { id: true } } },
  });
  if (row?.corporateActingUser || isActingUserEmail(row?.email)) {
    throw new Error("This account is managed by the corporate.");
  }
}

function mapUserOut(user) {
  if (!user) return null;
  const userRoles = Array.isArray(user.userRoles) ? user.userRoles : [];
  const roleIds = userRoles
    .map((ur) => ur.roleId || ur.role?.id)
    .filter(Boolean);
  const roles = userRoles
    .map((ur) => ({
      id: ur.role?.id || ur.roleId,
      name: ur.role?.roleName || null,
    }))
    .filter((r) => r.id);

  return {
    ...user,
    roleIds,
    roles,
    // Convenience: primary role id (legacy UIs)
    roleId: roleIds[0] ?? null,
  };
}

class UserService {
  static async createUser(data) {
    try {
      const { email, userType, tenantId, fullName, phone, roleId, roleIds, otp, isFirstLogin, teacherId } = data || {};
      requireValidPersonName(fullName, "Full name");
      requireValidEmail(email);
      optionalValidPhone(phone);
      requireValidPassword(data.password);
      await assertUserUniqueness(prisma, { email, phone }, tenantId ?? null);
      const hashedPassword = await bcrypt.hash(data.password, 10);

      // RBAC v2: roleId column dropped. Use roleIds array (or legacy single roleId).
      const roleIdsToAssign = roleIds ?? (roleId ? [roleId] : []);

      const user = await prisma.user.create({
        data: {
          email,
          password: hashedPassword,
          userType,
          tenantId: tenantId ?? null,
          fullName,
          phone,
          otp: otp ?? null,
          isFirstLogin,
        },
        select: userSelect,
      });

      // Assign roles via UserRole (many-to-many)
      if (roleIdsToAssign.length > 0 && tenantId) {
        for (const rid of roleIdsToAssign) {
          await prisma.userRole.create({
            data: { userId: user.id, roleId: rid, tenantId },
          });
        }
      }

      // Link teacher if teacherId is provided
      if (teacherId && tenantId) {
        await prisma.teacher.update({
          where: { id: teacherId, tenantId },
          data: { userId: user.id },
        });
      }

      // Re-fetch so roleIds are present after assignment
      const full = await prisma.user.findFirst({
        where: { id: user.id },
        select: userSelect,
      });
      return mapUserOut(full);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new Error(uniqueConstraintMessage(error, "A user with this email or phone already exists."));
      }
      throw error;
    }
  }

  static async getAllUsers(tenantId) {
    try {
      const where = {
        ...(tenantId ? { tenantId } : {}),
        ...visibleSchoolUser,
      };
      const users = await prisma.user.findMany({
        where,
        select: userSelect,
        orderBy: { createdAt: "desc" },
      });
      return users.map(mapUserOut);
    } catch (error) {
      throw new Error(`Failed to fetch users for tenant ID ${tenantId}: ${error.message}`);
    }
  }

  static async getUserById(userId, tenantId) {
    const user = await prisma.user.findFirst({
      where: {
        id: userId,
        ...(tenantId ? { tenantId } : {}),
        ...visibleSchoolUser,
      },
      select: userSelect,
    });
    return mapUserOut(user);
  }

  static async updateUser(userId, data) {
    await assertNotCorporateActingAccount(userId);
    const { email, userType, tenantId, fullName, phone, roleIds, otp, isFirstLogin, teacherId } = data || {};
    if (fullName !== undefined) requireValidPersonName(fullName, "Full name");
    if (email !== undefined) requireValidEmail(email);
    if (phone !== undefined) optionalValidPhone(phone);
    if (data.password) requireValidPassword(data.password);
    await assertUserUniqueness(prisma, { email, phone }, tenantId ?? null, userId);
    const updates = { email, userType, fullName, phone, isFirstLogin };
    if (tenantId !== undefined) updates.tenantId = tenantId;
    if (otp !== undefined) updates.otp = otp;
    Object.keys(updates).forEach((k) => updates[k] === undefined && delete updates[k]);

    await prisma.user.update({
      where: { id: userId },
      data: updates,
      select: { id: true },
    });

    // RBAC v2: Sync user roles (roleIds) — delete existing, create new
    if (roleIds !== undefined && tenantId) {
      // Delete all existing role assignments for this user in this tenant
      await prisma.userRole.deleteMany({
        where: { userId, tenantId },
      });

      // Create new role assignments
      for (const rid of roleIds) {
        if (!rid) continue;
        await prisma.userRole.create({
          data: { userId, roleId: rid, tenantId },
        });
      }

      // Bump permVersion to invalidate permission caches and force JWT refresh
      await prisma.user.update({
        where: { id: userId },
        data: { permVersion: { increment: 1 } },
      });
    }

    // Handle teacher linking/unlinking
    if (teacherId !== undefined && tenantId) {
      // Unlink any previously linked teacher
      await prisma.teacher.updateMany({
        where: { userId, tenantId },
        data: { userId: null },
      });

      // Link new teacher
      if (teacherId) {
        await prisma.teacher.update({
          where: { id: teacherId, tenantId },
          data: { userId },
        });
      }
    }

    // Always return fresh roles after sync
    const full = await prisma.user.findFirst({
      where: { id: userId },
      select: userSelect,
    });
    return mapUserOut(full);
  }

  static async deleteUser(userId) {
    await assertNotCorporateActingAccount(userId);
    const deleted = await prisma.user.delete({
      where: { id: userId },
      select: userSelect,
    });
    return mapUserOut(deleted);
  }

  static async createCompanyUser(data) {
    const { email, fullName, phone, roleId } = data || {};
    requireValidPersonName(fullName, "Full name");
    requireValidEmail(email);
    optionalValidPhone(phone);
    requireValidPassword(data.password);
    await assertUserUniqueness(prisma, { email, phone }, null);

    // Check if a company user with this email already exists
    const existing = await prisma.user.findFirst({
      where: { email, userType: "company", tenantId: null },
      select: { id: true },
    });
    if (existing) {
      throw new Error("A company user with this email already exists.");
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);
    return prisma.user.create({
      data: {
        email,
        fullName,
        phone,
        roleId,
        userType: "company",
        tenantId: null,
        password: hashedPassword,
      },
      select: userSelect,
    });
  }

  static async getAllCompanyUsers() {
    const users = await prisma.user.findMany({
      where: { userType: "company" },
      select: userSelect,
      orderBy: { createdAt: "desc" },
    });
    return users.map(mapUserOut);
  }

  static async updatePassword(userId, oldPassword, newPassword) {
    const acting = await prisma.corporateActingUser.findUnique({
      where: { userId },
      select: { admin: { select: { userId: true } } },
    });
    const targetId = acting?.admin?.userId || userId;
    const user = await prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, password: true },
    });

    if (!user) throw new Error("User not found.");

    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) throw new Error("Old password is incorrect.");

    requireValidPassword(newPassword, "New password");
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    });

    return { message: "Password updated successfully." };
  }

  static async findByPhone(phone, tenantId, select) {
    requireValidPhone(phone);
    try {
      return await AuthService.findUserByPhone(phone, tenantId, select);
    } catch (error) {
      if (String(error?.message || "").startsWith("Multiple accounts")) {
        throw new Error("Multiple accounts share this phone number. Ask the school to reset the password.");
      }
      throw error;
    }
  }

  static async findPasswordResetUser(phone, tenantId, select) {
    const schoolUser = await UserService.findByPhone(phone, tenantId, select);
    if (schoolUser || !tenantId) return schoolUser;
    const { findCorporateUserForSchoolPhone } = await import("../corporates/corporate-session.js");
    return findCorporateUserForSchoolPhone(phone, tenantId, select);
  }

  static async forgetPassword(phone, tenantId = null) {
    const user = await UserService.findPasswordResetUser(phone, tenantId, {
      id: true,
      phone: true,
      userType: true,
      registrationToken: true,
    });
    if (!user?.phone) throw new Error("No account uses this phone number.");
    if (user.userType === "corporate" && user.registrationToken) {
      throw new Error("Please complete setup using the one-time invite link sent to your phone.");
    }

    const otp = generateOTP();

    await prisma.user.update({
      where: { id: user.id },
      data: { otp },
    });

    const message = fillSmsTemplate("passwordReset", [["num", otp]]);
    await sendSMS(user.phone, message, { template: "passwordReset" });

    return { message: "OTP sent to your phone number." };
  }

  static async resetPasswordWithOTP(phone, otp, newPassword, tenantId = null) {
    requireValidOtp(otp);
    requireValidPassword(newPassword, "New password");
    const user = await UserService.findPasswordResetUser(phone, tenantId, {
      id: true,
      otp: true,
      userType: true,
      registrationToken: true,
    });
    if (!user) throw new Error("No account uses this phone number.");
    if (user.userType === "corporate" && user.registrationToken) {
      throw new Error("Please complete setup using the one-time invite link sent to your phone.");
    }

    if (user.otp !== otp) throw new Error("Invalid OTP.");

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword, otp: null },
    });

    return { message: "Password reset successfully." };
  }
}

export default UserService;
