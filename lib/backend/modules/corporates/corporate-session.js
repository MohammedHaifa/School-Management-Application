/**
 * Corporate admin sign-in on a linked school.
 * The JWT user is a hidden school user so existing createdBy keys resolve.
 * corporateUserId is the person. Every later request rechecks the link.
 */
import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { prisma } from "../../lib/prisma.js";
import { phoneLookupCandidates } from "../auth/auth.service.js";
import {
  ACTING_USER_EMAIL_PREFIX,
  ACTING_USER_EMAIL_SUFFIX,
  CORPORATE_ACCESS_MESSAGE,
  CORPORATE_INACTIVE_MESSAGE,
  CORPORATE_SUSPENDED_MESSAGE,
  corporateRecheckSkipped,
  evaluateCorporateSession,
} from "./corporate-access.js";

const SCHOOL_ADMIN_ROLE = "School Admin";

export class CorporateAccessError extends Error {
  constructor(message = CORPORATE_ACCESS_MESSAGE) {
    super(message);
    this.name = "CorporateAccessError";
    this.statusCode = 401;
    this.code = "CORPORATE_ACCESS_REVOKED";
  }
}

export function actingUserEmail(adminId, tenantId) {
  return `${ACTING_USER_EMAIL_PREFIX}${adminId}.${tenantId}${ACTING_USER_EMAIL_SUFFIX}`;
}

const sessionChecks = new WeakMap();

/**
 * @returns {Promise<CorporateAccessError | null>}
 * The same request is checked once. Login and password-reset paths return null
 * so a stale cookie cannot block them.
 */
export async function corporateSessionDenial(req, user, pathname) {
  const path = pathname || "";
  if (req && typeof req === "object") {
    const cached = sessionChecks.get(req);
    if (cached && cached.path === path) return cached.denial;
  }
  const denial = await computeCorporateSessionDenial(user, path);
  if (req && typeof req === "object") sessionChecks.set(req, { path, denial });
  return denial;
}

async function computeCorporateSessionDenial(user, pathname) {
  if (corporateRecheckSkipped(pathname)) return null;
  if (!user?.userId) return null;
  if (user.userType === "company" && !user.corporateAdminId) return null;
  try {
    await assertCorporateSession(user);
    return null;
  } catch (error) {
    if (error instanceof CorporateAccessError || error?.code === "CORPORATE_ACCESS_REVOKED") {
      return error;
    }
    throw error;
  }
}

/** Name for the permissions payload. The JWT does not carry it. */
export async function lookupCorporateName(corporateId) {
  if (!corporateId) return null;
  const row = await prisma.corporate.findUnique({
    where: { id: corporateId },
    select: { name: true },
  });
  return row?.name || null;
}

function cityOf(address) {
  if (!address || typeof address !== "object") return null;
  return address.city || address.town || null;
}

function requireJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not defined in environment variables");
  }
  return process.env.JWT_SECRET;
}

async function findCorporateLogin(loginId, byEmail) {
  const select = {
    id: true,
    email: true,
    password: true,
    fullName: true,
    status: true,
    deletedAt: true,
    registrationToken: true,
  };
  if (byEmail) {
    return prisma.user.findFirst({
      where: { email: loginId, tenantId: null, userType: "corporate", deletedAt: null },
      select,
    });
  }
  const phones = phoneLookupCandidates(loginId);
  if (!phones.length) return null;
  const matches = await prisma.user.findMany({
    where: { tenantId: null, userType: "corporate", deletedAt: null, phone: { in: phones } },
    select,
    take: 2,
  });
  if (matches.length > 1) {
    throw new Error("Multiple accounts share this phone number. Sign in with email.");
  }
  return matches[0] ?? null;
}

async function schoolAdminRoleId(tenantId) {
  const load = () =>
    prisma.role.findUnique({
      where: { uniqueRoleNamePerTenant: { tenantId, roleName: SCHOOL_ADMIN_ROLE } },
      select: { id: true },
    });
  const existing = await load();
  if (existing) return existing.id;
  const { seedDefaultRoles } = await import("../../rbac/seed-roles.js");
  await seedDefaultRoles(tenantId);
  const seeded = await load();
  if (!seeded) throw new Error("This school has no School Admin role.");
  return seeded.id;
}

async function ensureActingUser({ adminId, corporateId, tenantId, fullName }) {
  const roleId = await schoolAdminRoleId(tenantId);
  const email = actingUserEmail(adminId, tenantId);

  return prisma.$transaction(async (tx) => {
    let acting = await tx.corporateActingUser.findUnique({
      where: { corporate_acting_admin_school: { adminId, tenantId } },
      select: { userId: true, user: { select: { permVersion: true, status: true } } },
    });

    if (!acting) {
      let hidden = await tx.user.findFirst({
        where: { tenantId, email },
        select: { id: true, permVersion: true, status: true },
      });
      if (!hidden) {
        const password = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);
        hidden = await tx.user.create({
          data: {
            tenantId,
            fullName: fullName || "Corporate admin",
            email,
            password,
            userType: "tenant",
            isFirstLogin: false,
            status: "active",
          },
          select: { id: true, permVersion: true, status: true },
        });
      }
      acting = await tx.corporateActingUser.create({
        data: { adminId, corporateId, tenantId, userId: hidden.id },
        select: { userId: true, user: { select: { permVersion: true, status: true } } },
      });
    }

    if (acting.user.status !== "active") {
      await tx.user.update({ where: { id: acting.userId }, data: { status: "active" } });
    }

    const assigned = await tx.userRole.findFirst({
      where: { userId: acting.userId, roleId, tenantId },
      select: { userId: true },
    });
    if (!assigned) {
      await tx.userRole.create({ data: { userId: acting.userId, roleId, tenantId } });
    }

    await tx.corporateLastCampus.upsert({
      where: { adminId },
      create: { adminId, corporateId, tenantId },
      update: { corporateId, tenantId },
    });

    return { userId: acting.userId, permVersion: acting.user.permVersion ?? 0, roleId };
  });
}

/**
 * Open a school-admin session for a corporate person on one linked campus.
 * @param {{ userId: string, tenantId: string }} input
 */
export async function openCorporateSchoolSession({ userId, tenantId }) {
  const person = await prisma.user.findFirst({
    where: { id: userId, userType: "corporate", tenantId: null, deletedAt: null },
    select: {
      id: true,
      email: true,
      fullName: true,
      status: true,
      registrationToken: true,
      corporateAdmin: {
        select: {
          id: true,
          corporateId: true,
          corporate: { select: { id: true, name: true, status: true } },
        },
      },
    },
  });
  if (!person?.corporateAdmin) {
    throw new Error("This account cannot sign in to a school.");
  }
  if (person.registrationToken) {
    throw new Error("Please complete setup using the one-time invite link sent to your phone.");
  }
  if (person.status !== "active") {
    throw new CorporateAccessError("This account is not active.");
  }
  if (person.corporateAdmin.corporate.status !== "active") {
    throw new CorporateAccessError("This corporate is suspended.");
  }

  const campus = await prisma.corporateCampus.findFirst({
    where: { corporateId: person.corporateAdmin.corporateId, tenantId },
    select: { tenantId: true },
  });
  if (!campus) throw new Error("This school is not part of your corporate.");

  const acting = await ensureActingUser({
    adminId: person.corporateAdmin.id,
    corporateId: person.corporateAdmin.corporateId,
    tenantId,
    fullName: person.fullName,
  });

  const tokenPayload = {
    userId: acting.userId,
    email: person.email,
    fullName: person.fullName,
    userType: "tenant",
    tenantId,
    roleIds: [acting.roleId],
    permVersion: acting.permVersion ?? 0,
    corporateAdminId: person.corporateAdmin.id,
    corporateId: person.corporateAdmin.corporateId,
    corporateUserId: person.id,
  };
  const token = jwt.sign(tokenPayload, requireJwtSecret(), { expiresIn: "24400h" });

  return {
    token,
    user: {
      userId: acting.userId,
      email: person.email,
      fullName: person.fullName,
      userType: "tenant",
      tenantId,
      roles: [{ id: acting.roleId, name: SCHOOL_ADMIN_ROLE }],
      permVersion: acting.permVersion ?? 0,
      corporateAdminId: person.corporateAdmin.id,
      corporateId: person.corporateAdmin.corporateId,
      corporateUserId: person.id,
      corporateName: person.corporateAdmin.corporate.name,
    },
  };
}

/**
 * School-host login fallback. Returns null when this is not a corporate
 * password match, so the caller can keep the normal invalid-login message.
 */
export async function attemptCorporateSchoolLogin({ loginId, password, tenantId, byEmail }) {
  if (!tenantId) return null;
  const person = await findCorporateLogin(loginId, byEmail);
  if (!person) return null;
  if (person.registrationToken) {
    throw new Error("Please complete setup using the one-time invite link sent to your phone.");
  }
  const matches = person.password ? await bcrypt.compare(password, person.password) : false;
  if (!matches) return null;
  return openCorporateSchoolSession({ userId: person.id, tenantId });
}

export async function switchCorporateCampus({ corporateAdminId, corporateUserId, tenantId }) {
  if (!corporateAdminId || !corporateUserId || !tenantId) {
    throw new CorporateAccessError();
  }
  const admin = await prisma.corporateAdmin.findUnique({
    where: { id: corporateAdminId },
    select: { userId: true },
  });
  if (!admin || admin.userId !== corporateUserId) throw new CorporateAccessError();
  return openCorporateSchoolSession({ userId: corporateUserId, tenantId });
}

export async function listCorporateCampuses({ corporateAdminId, currentTenantId }) {
  if (!corporateAdminId) throw new CorporateAccessError();
  const admin = await prisma.corporateAdmin.findUnique({
    where: { id: corporateAdminId },
    select: {
      user: { select: { status: true, deletedAt: true } },
      corporate: {
        select: {
          id: true,
          name: true,
          status: true,
          campuses: {
            orderBy: { createdAt: "asc" },
            select: {
              tenantId: true,
              createdAt: true,
              tenant: { select: { schoolName: true, domain: true, contactAddress: true } },
            },
          },
        },
      },
    },
  });
  if (!admin?.corporate) throw new CorporateAccessError();
  if (admin.user?.deletedAt || admin.user?.status !== "active") {
    throw new CorporateAccessError(CORPORATE_INACTIVE_MESSAGE);
  }
  if (admin.corporate.status !== "active") {
    throw new CorporateAccessError(CORPORATE_SUSPENDED_MESSAGE);
  }
  return {
    corporateId: admin.corporate.id,
    corporateName: admin.corporate.name,
    currentTenantId: currentTenantId || null,
    campuses: admin.corporate.campuses.map((row) => ({
      tenantId: row.tenantId,
      schoolName: row.tenant?.schoolName || "",
      domain: row.tenant?.domain || null,
      city: cityOf(row.tenant?.contactAddress),
      current: row.tenantId === currentTenantId,
    })),
  };
}

/**
 * Refuse a corporate session whose school was unlinked or whose corporate
 * or admin is no longer active. Normal school users pass through.
 */
export async function assertCorporateSession(user) {
  if (!user?.userId) return;
  const acting = await prisma.corporateActingUser.findUnique({
    where: { userId: user.userId },
    select: {
      adminId: true,
      corporateId: true,
      tenantId: true,
      admin: {
        select: {
          corporate: { select: { status: true } },
          user: { select: { status: true, deletedAt: true } },
        },
      },
    },
  });
  const decision = evaluateCorporateSession({
    claimAdminId: user.corporateAdminId || null,
    claimCorporateId: user.corporateId || null,
    claimTenantId: user.tenantId || null,
    acting: acting
      ? {
          adminId: acting.adminId,
          corporateId: acting.corporateId,
          tenantId: acting.tenantId,
          corporateStatus: acting.admin?.corporate?.status || null,
          userStatus: acting.admin?.user?.status || null,
          deletedAt: acting.admin?.user?.deletedAt || null,
        }
      : null,
  });
  if (!decision.ok) throw new CorporateAccessError(decision.message);
}

/**
 * Password reset on a school host. The school account wins when the phone
 * belongs to that school. Otherwise a corporate admin of this school matches.
 */
export async function findCorporateUserForSchoolPhone(phone, tenantId, select) {
  if (!tenantId) return null;
  const phones = phoneLookupCandidates(phone);
  if (!phones.length) return null;
  const matches = await prisma.user.findMany({
    where: {
      tenantId: null,
      userType: "corporate",
      deletedAt: null,
      status: "active",
      phone: { in: phones },
      corporateAdmin: {
        corporate: { status: "active", campuses: { some: { tenantId } } },
      },
    },
    select,
    take: 2,
  });
  if (matches.length > 1) {
    throw new Error("Multiple accounts share this phone number. Ask the school to reset the password.");
  }
  return matches[0] ?? null;
}
