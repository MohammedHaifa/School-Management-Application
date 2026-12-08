/**
 * Company operations for a corporate: the group, its schools, and its admins.
 * A school stays a tenant. Linking never copies school data.
 */
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { phoneLookupCandidates } from "../auth/auth.service.js";
import {
  requireValidEmail,
  requireValidEntityName,
  requireValidPassword,
  requireValidPersonName,
  requireValidPhone,
} from "../../utils/format-validation.js";
import { corporateInviteExpiry, corporateSetupState } from "./corporate-access.js";
import { createRegistrationToken } from "../communication/admin-invite-sms.js";

const INVITE_DAYS = 3;
const STATUSES = new Set(["active", "inactive", "suspended"]);

const corporateDetail = {
  campuses: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      tenantId: true,
      createdAt: true,
      tenant: { select: { schoolName: true, domain: true, contactAddress: true } },
    },
  },
  admins: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      userId: true,
      createdAt: true,
      user: {
        select: {
          fullName: true,
          email: true,
          phone: true,
          status: true,
          registrationToken: true,
          registrationTokenExp: true,
        },
      },
    },
  },
};

function cityOf(address) {
  if (!address || typeof address !== "object") return null;
  return address.city || address.town || null;
}

/** Digits only, so sign-in and password reset match +91, 91, 0, and spaced forms. */
function canonicalPhone(value) {
  return String(value).replace(/\D/g, "");
}

function campusDto(row) {
  return {
    tenantId: row.tenantId,
    schoolName: row.tenant?.schoolName || "",
    domain: row.tenant?.domain || null,
    city: cityOf(row.tenant?.contactAddress),
    linkedAt: row.createdAt,
  };
}

function adminDto(row, now = new Date()) {
  return {
    id: row.id,
    userId: row.userId,
    fullName: row.user?.fullName || "",
    email: row.user?.email || "",
    phone: row.user?.phone || "",
    status: row.user?.status || "active",
    setup: corporateSetupState(row.user?.registrationToken, row.user?.registrationTokenExp, now),
    createdAt: row.createdAt,
  };
}

function corporateDto(row) {
  const campuses = (row.campuses || []).map(campusDto);
  const admins = (row.admins || []).map((admin) => adminDto(admin));
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    campusCount: campuses.length,
    adminCount: admins.length,
    campuses,
    admins,
  };
}

async function requireCorporate(corporateId) {
  const corporate = await prisma.corporate.findUnique({ where: { id: corporateId } });
  if (!corporate) throw new Error("Corporate not found.");
  return corporate;
}

async function deleteUsers(ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  for (const id of unique) {
    try {
      await prisma.user.delete({ where: { id } });
    } catch {
      const password = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);
      await prisma.user.update({
        where: { id },
        data: {
          status: "suspended",
          password,
          registrationToken: null,
          registrationTokenExp: null,
        },
      }).catch(() => {});
    }
  }
}

class CorporateService {
  static async list() {
    const rows = await prisma.corporate.findMany({
      orderBy: { createdAt: "desc" },
      include: corporateDetail,
    });
    return rows.map(corporateDto);
  }

  static async get(corporateId) {
    const row = await prisma.corporate.findUnique({
      where: { id: corporateId },
      include: corporateDetail,
    });
    return row ? corporateDto(row) : null;
  }

  static async create({ name, createdById }) {
    requireValidEntityName(name, "Corporate name");
    const row = await prisma.corporate.create({
      data: { name: String(name).trim(), createdById: createdById || null },
      include: corporateDetail,
    });
    return corporateDto(row);
  }

  static async update(corporateId, { name, status, updatedById }) {
    await requireCorporate(corporateId);
    const data = { updatedById: updatedById || null };
    if (name !== undefined) {
      requireValidEntityName(name, "Corporate name");
      data.name = String(name).trim();
    }
    if (status !== undefined) {
      if (!STATUSES.has(status)) throw new Error("Status must be active, inactive, or suspended.");
      data.status = status;
    }
    const row = await prisma.corporate.update({
      where: { id: corporateId },
      data,
      include: corporateDetail,
    });
    return corporateDto(row);
  }

  static async remove(corporateId) {
    const row = await prisma.corporate.findUnique({
      where: { id: corporateId },
      select: {
        id: true,
        admins: { select: { userId: true, actingUsers: { select: { userId: true } } } },
      },
    });
    if (!row) throw new Error("Corporate not found.");
    const userIds = row.admins.flatMap((admin) => [
      admin.userId,
      ...admin.actingUsers.map((acting) => acting.userId),
    ]);
    await prisma.corporate.delete({ where: { id: corporateId } });
    await deleteUsers(userIds);
    return { id: corporateId };
  }

  static async linkCampus(corporateId, tenantId, createdById) {
    await requireCorporate(corporateId);
    if (!tenantId) throw new Error("School is required.");
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true },
    });
    if (!tenant) throw new Error("School not found.");
    const alreadyLinked = await prisma.corporateCampus.findUnique({
      where: { tenantId },
      select: { id: true },
    });
    if (alreadyLinked) throw new Error("This school already belongs to a corporate.");
    try {
      await prisma.corporateCampus.create({
        data: { corporateId, tenantId, createdById: createdById || null },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new Error("This school already belongs to a corporate.");
      }
      throw error;
    }
    return CorporateService.get(corporateId);
  }

  static async unlinkCampus(corporateId, tenantId) {
    await requireCorporate(corporateId);
    const link = await prisma.corporateCampus.findFirst({
      where: { corporateId, tenantId },
      select: { id: true, actingUsers: { select: { userId: true } } },
    });
    if (!link) throw new Error("This school is not linked to the corporate.");
    const hiddenIds = link.actingUsers.map((row) => row.userId);
    await prisma.corporateCampus.delete({ where: { id: link.id } });
    await deleteUsers(hiddenIds);
    return CorporateService.get(corporateId);
  }

  static async inviteAdmin(corporateId, data, { headers, createdById } = {}) {
    const corporate = await requireCorporate(corporateId);
    requireValidPersonName(data?.fullName, "Admin name");
    requireValidEmail(data?.email, "Admin email");
    requireValidPhone(data?.phone, "Admin phone");
    const email = String(data.email).trim();
    const phone = canonicalPhone(data.phone);
    const fullName = String(data.fullName).trim();

    const emailTaken = await prisma.user.findFirst({
      where: { email, userType: "corporate", deletedAt: null },
      select: { id: true },
    });
    if (emailTaken) throw new Error("A corporate admin with this email already exists.");

    const phones = phoneLookupCandidates(phone);
    const phoneTaken = await prisma.user.findFirst({
      where: { userType: "corporate", deletedAt: null, phone: { in: phones } },
      select: { id: true },
    });
    if (phoneTaken) throw new Error("A corporate admin with this phone number already exists.");

    const token = createRegistrationToken();
    const tokenExp = corporateInviteExpiry();
    const password = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);
    const admin = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName,
          email,
          phone,
          password,
          userType: "corporate",
          tenantId: null,
          isFirstLogin: true,
          registrationToken: token,
          registrationTokenExp: tokenExp,
        },
      });
      return tx.corporateAdmin.create({
        data: { corporateId, userId: user.id, createdById: createdById || null },
        select: {
          id: true,
          userId: true,
          createdAt: true,
          user: {
            select: {
              fullName: true,
              email: true,
              phone: true,
              status: true,
              registrationToken: true,
              registrationTokenExp: true,
            },
          },
        },
      });
    });

    const { buildAppUrl } = await import("../../utils/app-base-url.js");
    const inviteLink = await buildAppUrl("/corporate-register", { token }, { headers });
    return {
      corporate: await CorporateService.get(corporateId),
      admin: adminDto(admin),
      invite: {
        inviteLink,
        token,
        tokenExpiresAt: tokenExp,
        expiresInDays: INVITE_DAYS,
        adminName: fullName,
        adminPhone: phone,
        adminEmail: email,
        corporateName: corporate.name,
      },
    };
  }

  static async resendInvite(corporateId, adminId, { headers } = {}) {
    const corporate = await requireCorporate(corporateId);
    const admin = await prisma.corporateAdmin.findFirst({
      where: { id: adminId, corporateId },
      select: {
        id: true,
        userId: true,
        createdAt: true,
        user: {
          select: {
            fullName: true,
            email: true,
            phone: true,
            status: true,
            registrationToken: true,
            registrationTokenExp: true,
          },
        },
      },
    });
    if (!admin) throw new Error("Corporate admin not found.");
    if (!admin.user?.registrationToken) {
      throw new Error("This admin has already finished setup.");
    }

    const token = createRegistrationToken();
    const tokenExp = corporateInviteExpiry();
    const updated = await prisma.user.update({
      where: { id: admin.userId },
      data: { registrationToken: token, registrationTokenExp: tokenExp },
      select: {
        fullName: true,
        email: true,
        phone: true,
        status: true,
        registrationToken: true,
        registrationTokenExp: true,
      },
    });
    const { buildAppUrl } = await import("../../utils/app-base-url.js");
    const inviteLink = await buildAppUrl("/corporate-register", { token }, { headers });
    return {
      admin: adminDto({ ...admin, user: updated }),
      invite: {
        inviteLink,
        token,
        tokenExpiresAt: tokenExp,
        expiresInDays: INVITE_DAYS,
        adminName: updated.fullName,
        adminPhone: updated.phone || "",
        adminEmail: updated.email,
        corporateName: corporate.name,
      },
    };
  }

  static async removeAdmin(corporateId, adminId) {
    await requireCorporate(corporateId);
    const admin = await prisma.corporateAdmin.findFirst({
      where: { id: adminId, corporateId },
      select: { id: true, userId: true, actingUsers: { select: { userId: true } } },
    });
    if (!admin) throw new Error("Corporate admin not found.");
    const hiddenIds = admin.actingUsers.map((row) => row.userId);
    await prisma.user.delete({ where: { id: admin.userId } });
    await deleteUsers(hiddenIds);
    return CorporateService.get(corporateId);
  }

  static async validateInvite(token) {
    if (!token) throw new Error("Token is required.");
    const user = await prisma.user.findFirst({
      where: { registrationToken: token, userType: "corporate" },
      select: {
        fullName: true,
        phone: true,
        email: true,
        registrationTokenExp: true,
        corporateAdmin: { select: { corporate: { select: { name: true } } } },
      },
    });
    if (!user) throw new Error("Invalid or expired registration link.");
    if (corporateSetupState(token, user.registrationTokenExp) !== "pending") {
      throw new Error("Registration link has expired. Please request a new one.");
    }
    return {
      fullName: user.fullName,
      phone: user.phone || "",
      email: user.email || "",
      corporateName: user.corporateAdmin?.corporate?.name || "",
    };
  }

  static async registerAdmin({ token, password }) {
    if (!token) throw new Error("Registration token is required.");
    requireValidPassword(password);
    const user = await prisma.user.findFirst({
      where: { registrationToken: token, userType: "corporate" },
      select: { id: true, email: true, registrationTokenExp: true },
    });
    if (!user) throw new Error("Invalid or expired registration link.");
    if (corporateSetupState(token, user.registrationTokenExp) !== "pending") {
      throw new Error("Registration link has expired. Please request a new one.");
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        isFirstLogin: false,
        registrationToken: null,
        registrationTokenExp: null,
      },
    });
    return {
      message: "Registration successful. Sign in with your email and password on any linked school.",
      email: user.email,
    };
  }
}

export default CorporateService;
