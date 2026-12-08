import { prisma } from "../../lib/prisma.js";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { createAdminInviteToken } from "../communication/admin-invite-sms.js";
import { seedDefaultRoles } from "../../rbac/seed-roles.js";
import { parseCampusPin } from "../staff-attendance/campus-geofence.js";
import {
  optionalValidPincode,
  requireValidDomain,
  requireValidEmail,
  requireValidEntityName,
  requireValidPassword,
  requireValidPersonName,
  requireValidPhone,
} from "../../utils/format-validation.js";

const ADMIN_INVITE_TTL_HOURS = 72;
const ADMIN_INVITE_TTL_DAYS = Math.round(ADMIN_INVITE_TTL_HOURS / 24);

async function publicSchoolLogo(logo) {
  if (!logo || typeof logo !== "string") return null;
  if (!logo.startsWith("https://storage.googleapis.com/")) return logo;
  try {
    const { signReadUrl } = await import("../uploads/uploads.service.js");
    return (await signReadUrl(logo)) || null;
  } catch {
    return null;
  }
}

// Pull every linked tenant-admin user (School Admin role) onto each tenant response
// so callers can see admin contact info without a second query.
// RBAC v2: Uses userRoles (many-to-many) to find users with the "School Admin" role.
const tenantInclude = {
  users: {
    where: {
      userRoles: { some: { role: { roleName: "School Admin" } } },
    },
    select: { id: true, fullName: true, email: true, phone: true },
    orderBy: { createdAt: "asc" },
  },
};

class TenantService {
  static async createTenant(data) {
    const {
      schoolName,
      contactAddress,
      contactPhone,
      contactEmail,
      subscriptionPlan,
      domain,
      logo,
      caption,
    } = data || {};

    // Domain is stored exactly as provided (e.g. "localhost:3000" or "school.example.com")
    const tenant = await prisma.tenant.create({
      data: {
        schoolName,
        contactAddress,
        contactPhone,
        contactEmail,
        subscriptionPlan,
        domain,
        logo,
        caption,
      },
      include: tenantInclude,
    });
    try {
      const { ensureBillingProfile } = await import("../billing/billing.service.js");
      await ensureBillingProfile(tenant.id);
    } catch (error) {
      console.error("[billing] failed to seed profile for new tenant:", error?.message || error);
    }
    return tenant;
  }

  static async getAllTenants() {
    return prisma.tenant.findMany({
      orderBy: { createdAt: "desc" },
      include: tenantInclude,
    });
  }

  static async getTenantById(tenantId) {
    return prisma.tenant.findUnique({
      where: { id: tenantId },
      include: tenantInclude,
    });
  }

  static async updateTenant(tenantId, data) {
    const {
      schoolName,
      contactAddress,
      contactPhone,
      contactEmail,
      subscriptionPlan,
      domain,
      logo,
      caption,
    } = data || {};

    if (schoolName !== undefined) requireValidEntityName(schoolName, "School name");
    if (contactEmail !== undefined) requireValidEmail(contactEmail, "Contact email");
    if (contactPhone) requireValidPhone(contactPhone, "Contact phone");
    if (domain) requireValidDomain(domain);
    if (contactAddress?.zip) optionalValidPincode(contactAddress.zip, "ZIP code");

    const updates = {
      schoolName,
      contactAddress,
      contactPhone,
      contactEmail,
      subscriptionPlan,
      domain,
      logo,
      caption,
      ...parseCampusPin(data || {}),
    };
    Object.keys(updates).forEach((k) => updates[k] === undefined && delete updates[k]);

    return prisma.tenant.update({
      where: { id: tenantId },
      data: updates,
      include: tenantInclude,
    });
  }

  static async getIdCardTemplate(tenantId) {
    const { normalizeIdCardTemplate } = await import("../print/id-card.js");
    const { schoolIdentityFromTenant } = await import("../print/letterhead.js");
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        schoolName: true,
        logo: true,
        caption: true,
        contactPhone: true,
        contactEmail: true,
        contactAddress: true,
        idCardTemplate: true,
      },
    });
    if (!tenant) return null;
    return {
      template: normalizeIdCardTemplate(tenant.idCardTemplate),
      school: schoolIdentityFromTenant(tenant),
    };
  }

  static async updateIdCardTemplate(tenantId, raw) {
    const { normalizeIdCardTemplate } = await import("../print/id-card.js");
    const { schoolIdentityFromTenant } = await import("../print/letterhead.js");
    const template = normalizeIdCardTemplate(raw);
    const tenant = await prisma.tenant.update({
      where: { id: tenantId },
      data: { idCardTemplate: template },
      select: {
        schoolName: true,
        logo: true,
        caption: true,
        contactPhone: true,
        contactEmail: true,
        contactAddress: true,
        idCardTemplate: true,
      },
    });
    return {
      template: normalizeIdCardTemplate(tenant.idCardTemplate),
      school: schoolIdentityFromTenant(tenant),
    };
  }

  static async getPrintLetterhead(tenantId) {
    const { normalizeLetterhead, schoolIdentityFromTenant } = await import(
      "../print/letterhead.js"
    );
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        schoolName: true,
        logo: true,
        caption: true,
        contactPhone: true,
        contactEmail: true,
        contactAddress: true,
        printLetterhead: true,
      },
    });
    if (!tenant) return null;
    return {
      letterhead: normalizeLetterhead(tenant.printLetterhead),
      school: schoolIdentityFromTenant(tenant),
    };
  }

  static async updatePrintLetterhead(tenantId, raw) {
    const { normalizeLetterhead, schoolIdentityFromTenant } = await import(
      "../print/letterhead.js"
    );
    const letterhead = normalizeLetterhead(raw);
    const tenant = await prisma.tenant.update({
      where: { id: tenantId },
      data: { printLetterhead: letterhead },
      select: {
        schoolName: true,
        logo: true,
        caption: true,
        contactPhone: true,
        contactEmail: true,
        contactAddress: true,
        printLetterhead: true,
      },
    });
    return {
      letterhead: normalizeLetterhead(tenant.printLetterhead),
      school: schoolIdentityFromTenant(tenant),
    };
  }

  static async deleteTenant(tenantId) {
    return prisma.tenant.delete({ where: { id: tenantId } });
  }

  static getTenantByDomain = async (domain) => {
    try {
      // Body may be Origin (http://localhost:3000) or host (localhost:3000).
      // DB may store either form — try exact candidate matches, never rewrite stored domain.
      const { domainLookupCandidates } = await import("../../auth/tenant-resolution.js");
      const candidates = domainLookupCandidates(domain);
      if (!candidates.length) return null;
      return await prisma.tenant.findFirst({
        where: { domain: { in: candidates } },
      });
    } catch (error) {
      console.log(error);
      throw new Error("Database error while fetching tenant details");
    }
  };

  /**
   * Public school finder for the EduX phone app. Returns only the name, logo,
   * and host. Never the contact row, campus pin, or billing fields.
   *
   * @param {string | null | undefined} raw
   * @returns {Promise<{ error: { status: number, message: string } } | { school: { schoolName: string, logo: string | null, host: string, origin: string } }>}
   */
  static findPublicSchoolHost = async (raw) => {
    const { schoolHostInput, originForStoredDomain } = await import("../../auth/tenant-resolution.js");
    const parsed = schoolHostInput(raw);
    if (!parsed.ok) return { error: { status: 400, message: parsed.message } };

    const tenant = await prisma.tenant.findFirst({
      where: {
        OR: parsed.candidates.map((domain) => ({
          domain: { equals: domain, mode: "insensitive" },
        })),
      },
      select: { schoolName: true, logo: true, domain: true },
    });
    if (!tenant?.domain) {
      return { error: { status: 404, message: "No school is registered for this domain." } };
    }

    const origin = originForStoredDomain(tenant.domain);
    const host = origin ? new URL(origin).host : parsed.host;
    return {
      school: {
        schoolName: tenant.schoolName,
        logo: await publicSchoolLogo(tenant.logo),
        host,
        origin: origin || `https://${parsed.host}`,
      },
    };
  };

  static async onboardTenant(data, { headers } = {}) {
    requireValidEntityName(data.schoolName, "School name");
    requireValidEmail(data.contactEmail, "Contact email");
    requireValidPhone(data.contactPhone, "Contact phone");
    requireValidPersonName(data.adminFullName, "Admin name");
    requireValidEmail(data.adminEmail, "Admin email");
    requireValidPhone(data.adminPhone, "Admin phone");
    requireValidDomain(data.domain);
    optionalValidPincode(data.contactAddress?.zip, "ZIP code");
    const token = createAdminInviteToken();
    const tokenExp = new Date(Date.now() + ADMIN_INVITE_TTL_HOURS * 60 * 60 * 1000);
    // Random unusable password until the admin completes the one-time link.
    const password = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);

    const tenantId = await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          ...(data.id ? { id: data.id } : {}),
          schoolName: data.schoolName,
          contactAddress: data.contactAddress,
          contactPhone: data.contactPhone,
          contactEmail: data.contactEmail,
          subscriptionPlan: data.subscriptionPlan,
          domain: data.domain,
          logo: data.logo,
          caption: data.caption,
        },
      });

      // Create the initial admin user. Role assignment happens after seeding
      // (seedDefaultRoles runs outside the transaction because it uses raw SQL).
      await tx.user.create({
        data: {
          fullName: data.adminFullName,
          email: data.adminEmail,
          phone: data.adminPhone,
          password,
          userType: "tenant",
          tenantId: tenant.id,
          isFirstLogin: true,
          registrationToken: token,
          registrationTokenExp: tokenExp,
        },
      });

      const { setEnabledModulesInTransaction } = await import("../entitlements/entitlements.service.js");
      await setEnabledModulesInTransaction(tx, tenant.id, data.enabledModules ?? [], data.createdById ?? null);

      return tenant.id;
    });

    // Seed default roles, groups, and role_permissions for the new tenant (bulk).
    // Outside the transaction: seeder uses raw SQL and stamps rbacSeedVersion.
    // The tenant and user are already committed, so this is safe.
    try {
      await seedDefaultRoles(tenantId); // marks tenant.rbacSeedVersion = current

      // Assign the "School Admin" role to the newly created admin user.
      const adminUser = await prisma.user.findFirst({
        where: { tenantId, email: data.adminEmail },
        select: { id: true },
      });

      const adminRole = await prisma.role.findUnique({
        where: { uniqueRoleNamePerTenant: { tenantId, roleName: "School Admin" } },
        select: { id: true },
      });

      if (adminUser && adminRole) {
        await prisma.userRole.create({
          data: {
            userId: adminUser.id,
            roleId: adminRole.id,
            tenantId,
          },
        });
      }

      if (adminUser) {
        const { ensureEmployeeForUser } = await import("../teachers/ensure-employee-for-user.js");
        await ensureEmployeeForUser(tenantId, adminUser.id);
      }
    } catch (error) {
      console.error(`[TenantService] Failed to seed roles for tenant ${tenantId}:`, error.message);
      // Don't fail the whole operation — tenant is created, roles can be seeded manually
    }

    try {
      const { ensureNotificationDefaults } = await import("../communication/notification-defaults.seed.js");
      await ensureNotificationDefaults(tenantId, { force: true });
    } catch (error) {
      console.error(`[TenantService] Failed to seed notification defaults for tenant ${tenantId}:`, error.message);
    }

    const { buildAppUrl } = await import("../../utils/app-base-url.js");
    const inviteLink = await buildAppUrl(
      "/admin-register",
      { token },
      { headers, tenantId },
    );

    // Re-fetch outside the transaction so the response includes the admin user.
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      include: tenantInclude,
    });

    return {
      tenant,
      invite: {
        inviteLink,
        token,
        tokenExpiresAt: tokenExp,
        expiresInDays: ADMIN_INVITE_TTL_DAYS,
        adminName: data.adminFullName,
        adminPhone: data.adminPhone,
        adminEmail: data.adminEmail,
        schoolName: data.schoolName,
      },
    };
  }

  static async validateAdminInviteToken(token) {
    if (!token) throw new Error("Token is required.");

    const user = await prisma.user.findFirst({
      where: { registrationToken: token, userType: "tenant" },
      include: { tenant: { select: { schoolName: true } } },
    });

    if (!user) throw new Error("Invalid or expired registration link.");
    if (!user.registrationTokenExp || new Date() > user.registrationTokenExp) {
      throw new Error("Registration link has expired. Please request a new one.");
    }

    return {
      fullName: user.fullName,
      phone: user.phone || "",
      email: user.email || "",
      schoolName: user.tenant?.schoolName || "",
    };
  }

  static async registerAdmin({ token, password }) {
    if (!token) throw new Error("Registration token is required.");
    requireValidPassword(password);

    const user = await prisma.user.findFirst({
      where: { registrationToken: token, userType: "tenant" },
    });

    if (!user) throw new Error("Invalid or expired registration link.");
    if (!user.registrationTokenExp || new Date() > user.registrationTokenExp) {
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

    if (user.tenantId) {
      const { ensureEmployeeForUser } = await import("../teachers/ensure-employee-for-user.js");
      await ensureEmployeeForUser(user.tenantId, user.id);
    }

    return {
      message: "Registration successful. Please sign in with your email and password.",
      email: user.email,
    };
  }
}

export default TenantService;
