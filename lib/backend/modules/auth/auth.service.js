// src/modules/auth/auth.service.js  (Prisma version — RBAC v2)
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import { prisma } from "../../lib/prisma.js";

dotenv.config();

function looksLikeEmail(value) {
  return typeof value === "string" && value.includes("@");
}

/** Stored phones are 10-digit, +91, or 91-prefixed. Match all common forms. */
export function phoneLookupCandidates(value) {
  const raw = String(value || "").trim();
  if (!raw) return [];
  const digits = raw.replace(/\D/g, "");
  const last10 = digits.length >= 10 ? digits.slice(-10) : digits;
  const candidates = new Set([raw]);
  if (digits) candidates.add(digits);
  if (last10) {
    candidates.add(last10);
    candidates.add(`+91${last10}`);
    candidates.add(`91${last10}`);
    candidates.add(`0${last10}`);
  }
  return [...candidates];
}

class AuthService {
  static async findUserByPhone(phone, tenantId, userSelect) {
    const phones = phoneLookupCandidates(phone);
    if (!phones.length) return null;

    const matches = await prisma.user.findMany({
      where: tenantId
        ? { tenantId, phone: { in: phones } }
        : { tenantId: null, userType: "company", phone: { in: phones } },
      select: userSelect,
      take: 2,
    });

    if (matches.length > 1) {
      throw new Error("Multiple accounts share this phone number. Sign in with email.");
    }
    return matches[0] ?? null;
  }

  static async login(identifier, password, tenantId = null) {
    try {
      const loginId = String(identifier || "").trim();
      if (!loginId || !password) {
        throw new Error("Invalid email, phone, or password.");
      }

      // Email is unique per tenant (@@unique([tenantId, email])).
      // Phone is optional and not unique in schema — reject ambiguous matches.
      // Tenant login: tenantId from Host → Tenant.domain (issue #11).
      // Company login (no host tenant): company-scoped row (tenantId IS NULL).
      const userSelect = {
        id: true,
        email: true,
        password: true,
        userType: true,
        tenantId: true,
        fullName: true,
        permVersion: true,
        registrationToken: true,
        corporateActingUser: { select: { id: true } },
        userRoles: {
          select: {
            roleId: true,
            role: {
              select: { id: true, roleName: true },
            },
          },
        },
      };

      let user = null;
      const byEmail = looksLikeEmail(loginId);
      // School host (domain → tenant) or tenant build: never accept company users.
      // Company users may sign in only on the platform host with no school domain.
      const isCompanySurface = process.env.NEXT_PUBLIC_HOST_TYPE === "company";
      // Company build: platform login first. Do not treat a matching
      // tenant domain (e.g. localhost:3000) as school login.
      const isSchoolLogin = !isCompanySurface && Boolean(tenantId);

      if (isSchoolLogin) {
        if (!tenantId) {
          throw new Error("Invalid email, phone, or password.");
        }
        user = byEmail
          ? await prisma.user.findUnique({
              where: { user_email_per_tenant: { tenantId, email: loginId } },
              select: userSelect,
            })
          : await AuthService.findUserByPhone(loginId, tenantId, userSelect);
      } else {
        user = byEmail
          ? await prisma.user.findFirst({
              where: { email: loginId, tenantId: null, userType: "company" },
              select: userSelect,
            })
          : await AuthService.findUserByPhone(loginId, null, userSelect);
      }

      if (!user) {
        if (isSchoolLogin && tenantId) {
          const { attemptCorporateSchoolLogin } = await import("../corporates/corporate-session.js");
          const corporateSession = await attemptCorporateSchoolLogin({
            loginId,
            password,
            tenantId,
            byEmail,
          });
          if (corporateSession) return corporateSession;

          const companyUser = byEmail
            ? await prisma.user.findFirst({
                where: { email: loginId, tenantId: null, userType: "company" },
                select: { password: true },
              })
            : await AuthService.findUserByPhone(loginId, null, { password: true });
          if (companyUser?.password && (await bcrypt.compare(password, companyUser.password))) {
            throw new Error("This account cannot sign in to a school. Use the platform login.");
          }
        }
        throw new Error("Invalid email, phone, or password.");
      }

      if (user.corporateActingUser) {
        throw new Error("Sign in with your corporate admin email or phone.");
      }

      if (isSchoolLogin) {
        if (user.userType === "company" || user.tenantId !== tenantId) {
          throw new Error("This account cannot sign in to a school. Use the platform login.");
        }
      } else if (user.userType !== "company" || user.tenantId) {
        throw new Error("This account cannot sign in to the platform. Use the school login.");
      }

      if (user.registrationToken) {
        throw new Error(
          "Please complete setup using the one-time invite link sent to your phone."
        );
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        throw new Error("Invalid email, phone, or password.");
      }

      if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is not defined in environment variables");
      }

      // RBAC v2: JWT carries lightweight identity only.
      // Permissions are resolved server-side on every request.
      const roleIds = user.userRoles?.map((ur) => ur.roleId) ?? [];

      const tokenPayload = {
        userId: user.id,
        email: user.email,                    // Lightweight identity
        userType: user.userType,
        tenantId: user.tenantId,
        roleIds,
        permVersion: user.permVersion ?? 0,
      };

      const token = jwt.sign(tokenPayload, process.env.JWT_SECRET, {
        expiresIn: "24400h",
      });

      // Return full authorization context for frontend
      const roles = user.userRoles?.map((ur) => ({
        id: ur.roleId,
        name: ur.role?.roleName ?? 'Unknown',
      })) ?? [];

      const sanitizedUser = {
        userId: user.id,
        email: user.email,
        fullName: user.fullName,
        userType: user.userType,
        tenantId: user.tenantId,
        roles,                                 // NEW: multiple roles
        permVersion: user.permVersion ?? 0,    // NEW
      };

      return { token, user: sanitizedUser };
    } catch (error) {
      console.error("Error during login:", error.message);
      throw error;
    }
  }
}

export default AuthService;
